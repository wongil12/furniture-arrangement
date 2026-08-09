import { DraftDocumentV1Schema, decode } from "@furniture-arrangement/contracts/browser";
import { sha256Hex, validateDraftDocumentV1, type ValidationIssue } from "@furniture-arrangement/domain/browser";
import { replayOrConflict, requestHash, storeCommandResult } from "./command.js";
import { SignedCursorCodec } from "./cursor.js";
import { NO_PUBLISH_FAULTS, type PublishFaultInjector } from "./fault.js";
import {
  Tf03ApiError, clonePublic, iso,
  type DraftDocumentV1, type DraftListSnapshot, type DraftRecord, type DraftState,
  type LayoutSnapshotRecord, type PostRecord, type SnapshotFurniture, type SnapshotStructure, type SnapshotWall,
  type Tf03MutableState, type Tf03Runtime, type Tf03Store, type ValidationSummary,
} from "./model.js";

const DEFAULT_DOCUMENT: DraftDocumentV1 = Object.freeze({
  snapshotSchemaVersion: 1,
  geometry: null,
  structures: Object.freeze([]),
  furniture: Object.freeze([]),
  publication: Object.freeze({ title: "", description: "" }),
});

export type DraftView =
  | { readonly id: string; readonly state: "ACTIVE"; readonly revision: number; readonly document: DraftDocumentV1; readonly validation: ValidationSummary; readonly createdAt: string; readonly updatedAt: string }
  | { readonly id: string; readonly state: "PUBLISHED"; readonly revision: number; readonly publishedPostId: string; readonly publishedAt: string };

export type DraftListItem =
  | { readonly kind: "ACTIVE_DRAFT"; readonly draftId: string; readonly state: "ACTIVE"; readonly revision: number; readonly createdAt: string; readonly updatedAt: string; readonly room: { readonly kind: "RECTANGLE"; readonly widthMm: number; readonly depthMm: number } | null; readonly furnitureCount: number; readonly structureCount: number; readonly publishable: boolean; readonly issueCount: number; readonly links: { readonly edit: string } }
  | { readonly kind: "PUBLISHED_DRAFT"; readonly draftId: string; readonly state: "PUBLISHED"; readonly createdAt: string; readonly updatedAt: string; readonly publishedAt: string; readonly publishedPost: { readonly postId: string; readonly title: string; readonly publishedAt: string; readonly url: string } };

export interface PublishResult { readonly result: "PUBLISHED" | "ALREADY_PUBLISHED"; readonly draftId: string; readonly postId: string; readonly snapshotId?: string }

export interface CommandResponse<T> { readonly replay: boolean; readonly status: number; readonly value: T }
export interface Page<T> { readonly data: readonly T[]; readonly nextCursor: string | null; readonly limit: number }

function assertDocument(input: unknown): DraftDocumentV1 {
  const decoded = decode<DraftDocumentV1>(DraftDocumentV1Schema, input);
  if (!decoded.ok) throw new Tf03ApiError(decoded.code === "UNSUPPORTED_GEOMETRY_VERSION" ? 422 : 400, decoded.code, "입력값을 확인해 주세요.", { paths: decoded.paths });
  return structuredClone(decoded.value);
}

function validateDocument(document: DraftDocumentV1): ValidationSummary {
  const domain = validateDraftDocumentV1(document);
  const issues: ValidationIssue[] = [...domain.issues];
  if (document.publication.title.trim().length === 0) issues.push({ path: "document.publication.title", code: "TITLE_REQUIRED", severity: "ERROR" });
  for (const item of document.furniture) if (item.name.trim().length === 0) issues.push({ path: `document.furniture.${item.draftFurnitureId}.name`, code: "NAME_REQUIRED", severity: "ERROR" });
  for (const kind of ["DOOR", "WINDOW"] as const) if (document.structures.filter((item) => item.kind === kind).length > 4) issues.push({ path: "document.structures", code: `${kind}_LIMIT_EXCEEDED`, severity: "ERROR" });
  issues.sort((left, right) => `${left.code}\u0000${left.path}`.localeCompare(`${right.code}\u0000${right.path}`));
  return Object.freeze({ publishable: issues.length === 0 && domain.conflicts.length === 0, issues: Object.freeze(issues), conflicts: Object.freeze([...domain.conflicts]) });
}

function toView(record: DraftRecord): DraftView {
  if (record.state === "PUBLISHED") {
    if (!record.publishedPostId || record.publishedAtMs === null) throw new Error("corrupt published draft");
    return clonePublic({ id: record.id, state: "PUBLISHED", revision: record.revision, publishedPostId: record.publishedPostId, publishedAt: iso(record.publishedAtMs) });
  }
  return clonePublic({ id: record.id, state: "ACTIVE", revision: record.revision, document: record.document, validation: record.validation, createdAt: iso(record.createdAtMs), updatedAt: iso(record.updatedAtMs) });
}

function loadOwned(state: Tf03MutableState, ownerId: string, draftId: string): DraftRecord {
  const draft = state.drafts.get(draftId);
  if (!draft || draft.ownerId !== ownerId) throw new Tf03ApiError(404, "RESOURCE_NOT_FOUND", "요청한 리소스를 찾을 수 없습니다.");
  return draft;
}

export class DraftService {
  constructor(
    private readonly store: Tf03Store,
    private readonly runtime: Tf03Runtime,
    private readonly cursors: SignedCursorCodec,
    private readonly faults: PublishFaultInjector = NO_PUBLISH_FAULTS,
  ) {}

  async create(ownerId: string, input: unknown | null, idempotencyKey: string): Promise<CommandResponse<DraftView>> {
    const document = input === null ? structuredClone(DEFAULT_DOCUMENT) : assertDocument(input);
    const hash = requestHash({ document: document as never });
    return this.store.transaction((state) => {
      const scopeId = `user:${ownerId}`;
      const prior = replayOrConflict<DraftView>(state, scopeId, "CREATE_DRAFT", idempotencyKey, hash);
      if (prior) return prior;
      const now = this.runtime.now();
      const record: DraftRecord = Object.freeze({ id: this.runtime.newId("draft"), ownerId, state: "ACTIVE", revision: 0, document, validation: validateDocument(document), publishedPostId: null, createdAtMs: now, updatedAtMs: now, publishedAtMs: null });
      state.drafts.set(record.id, record);
      const value = toView(record);
      storeCommandResult(state, { scopeId, operation: "CREATE_DRAFT", key: idempotencyKey, requestHash: hash, status: 201, value, resourceId: record.id, eventId: null, createdAtMs: now });
      return { replay: false, status: 201, value };
    });
  }

  async get(ownerId: string, draftId: string): Promise<DraftView> {
    return toView(loadOwned(this.store.state, ownerId, draftId));
  }

  async replace(ownerId: string, draftId: string, expectedRevision: number, input: unknown, idempotencyKey: string): Promise<CommandResponse<DraftView>> {
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw new Tf03ApiError(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
    const document = assertDocument(input);
    const hash = requestHash({ draftId, expectedRevision, document: document as never });
    return this.store.transaction((state) => {
      const scopeId = `user:${ownerId}`;
      const prior = replayOrConflict<DraftView>(state, scopeId, "REPLACE_DRAFT", idempotencyKey, hash);
      if (prior) return prior;
      const current = loadOwned(state, ownerId, draftId);
      if (current.state !== "ACTIVE") throw new Tf03ApiError(404, "RESOURCE_NOT_FOUND", "요청한 리소스를 찾을 수 없습니다.");
      if (current.revision !== expectedRevision) throw new Tf03ApiError(409, "REVISION_CONFLICT", "다른 변경이 먼저 반영되었습니다.", { currentRevision: current.revision });
      const now = this.runtime.now();
      const updated: DraftRecord = Object.freeze({ ...current, revision: current.revision + 1, document, validation: validateDocument(document), updatedAtMs: now });
      state.drafts.set(updated.id, updated);
      const value = toView(updated);
      storeCommandResult(state, { scopeId, operation: "REPLACE_DRAFT", key: idempotencyKey, requestHash: hash, status: 200, value, resourceId: updated.id, eventId: null, createdAtMs: now });
      return { replay: false, status: 200, value };
    });
  }

  async list(ownerId: string, stateFilter: DraftState, cursor: string | null = null, limit = 20): Promise<Page<DraftListItem>> {
    if ((stateFilter !== "ACTIVE" && stateFilter !== "PUBLISHED") || !Number.isSafeInteger(limit) || limit < 1 || limit > 20) throw new Tf03ApiError(400, "VALIDATION_FAILED", "목록 요청을 확인해 주세요.");
    return this.store.transaction((state) => {
      let list: DraftListSnapshot;
      let start = 0;
      const now = this.runtime.now();
      if (cursor === null) {
        const members = [...state.drafts.values()].filter((draft) => draft.ownerId === ownerId && draft.state === stateFilter).sort((left, right) => right.updatedAtMs - left.updatedAtMs || right.id.localeCompare(left.id)).map((draft) => ({ draftId: draft.id, sortUpdatedAtMs: draft.updatedAtMs, sortId: draft.id }));
        list = Object.freeze({ id: this.runtime.newId("list"), ownerId, state: stateFilter, expiresAtMs: now + 15 * 60_000, members: Object.freeze(members) });
        state.draftLists.set(list.id, list);
      } else {
        const payload = this.cursors.decode(cursor);
        if (payload.k !== "draft" || payload.owner !== ownerId || payload.state !== stateFilter || typeof payload.list !== "string" || typeof payload.at !== "number" || !Number.isSafeInteger(payload.at) || typeof payload.id !== "string" || typeof payload.exp !== "number" || !Number.isSafeInteger(payload.exp)) throw new Tf03ApiError(400, "INVALID_CURSOR", "cursor를 확인해 주세요.");
        const found = state.draftLists.get(payload.list);
        if (!found || found.ownerId !== ownerId || found.state !== stateFilter || found.expiresAtMs <= now || payload.exp !== found.expiresAtMs) throw new Tf03ApiError(400, "INVALID_CURSOR", "cursor를 확인해 주세요.");
        list = found;
        const boundary = list.members.findIndex((member) => member.sortUpdatedAtMs === payload.at && member.sortId === payload.id);
        if (boundary < 0) throw new Tf03ApiError(400, "INVALID_CURSOR", "cursor를 확인해 주세요.");
        start = boundary + 1;
      }
      const selected = list.members.slice(start, start + limit);
      const data = selected.map(({ draftId }) => this.projectListItem(state, loadOwned(state, ownerId, draftId)));
      const offset = start + selected.length;
      const last = selected.at(-1);
      const nextCursor = offset < list.members.length && last ? this.cursors.encode({ k: "draft", owner: ownerId, state: stateFilter, list: list.id, at: last.sortUpdatedAtMs, id: last.sortId, exp: list.expiresAtMs }) : null;
      return { data, nextCursor, limit };
    });
  }

  async publish(ownerId: string, draftId: string, expectedRevision: number, publicDisclosureAcknowledged: boolean, idempotencyKey: string, requestId: string): Promise<CommandResponse<PublishResult>> {
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw new Tf03ApiError(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
    const hash = requestHash({ draftId, expectedRevision, publicDisclosureAcknowledged });
    return this.store.transaction(async (state) => {
      const scopeId = `user:${ownerId}`;
      const prior = replayOrConflict<PublishResult>(state, scopeId, "PUBLISH_DRAFT", idempotencyKey, hash);
      if (prior) return prior;
      const current = loadOwned(state, ownerId, draftId);
      const now = this.runtime.now();
      if (current.state === "PUBLISHED") {
        if (!current.publishedPostId) throw new Error("corrupt published draft");
        const value: PublishResult = { result: "ALREADY_PUBLISHED", draftId, postId: current.publishedPostId };
        storeCommandResult(state, { scopeId, operation: "PUBLISH_DRAFT", key: idempotencyKey, requestHash: hash, status: 200, value, resourceId: current.publishedPostId, eventId: null, createdAtMs: now });
        return { replay: false, status: 200, value };
      }
      if (!publicDisclosureAcknowledged) throw new Tf03ApiError(422, "PUBLIC_DISCLOSURE_REQUIRED", "공개 고지를 확인해 주세요.");
      if (current.revision !== expectedRevision) throw new Tf03ApiError(409, "REVISION_CONFLICT", "다른 변경이 먼저 반영되었습니다.", { currentRevision: current.revision });
      const validation = validateDocument(current.document);
      if (!validation.publishable || !current.document.geometry) throw new Tf03ApiError(422, "VALIDATION_FAILED", "공개할 수 없는 배치입니다.", undefined, validation.conflicts);

      const snapshot = await this.deriveSnapshot(current, now);
      state.snapshots.set(snapshot.id, Object.freeze({ ...snapshot, walls: [], structures: [], furniture: [] }));
      this.faults.hit("AFTER_SNAPSHOT_HEADER_INSERT");
      state.snapshots.set(snapshot.id, Object.freeze({ ...snapshot, structures: [], furniture: [] }));
      this.faults.hit("AFTER_WALL_BATCH_INSERT");
      state.snapshots.set(snapshot.id, Object.freeze({ ...snapshot, furniture: [] }));
      this.faults.hit("AFTER_STRUCTURE_BATCH_INSERT");
      state.snapshots.set(snapshot.id, snapshot);
      this.faults.hit("AFTER_FURNITURE_BATCH_INSERT");
      this.faults.hit("AFTER_PLACEMENT_BATCH_INSERT");

      const post: PostRecord = Object.freeze({ id: this.runtime.newId("post"), ownerId, authorDisplayName: "사용자", layoutSnapshotId: snapshot.id, sourceDraftId: current.id, title: current.document.publication.title.trim(), description: current.document.publication.description.trim(), publicDisclosurePolicyVersion: this.runtime.publicDisclosurePolicyVersion, publicDisclosureAcknowledgedAtMs: now, createdAtMs: now, ownPublic: true });
      state.posts.set(post.id, post);
      this.faults.hit("AFTER_POST_INSERT");
      state.drafts.set(current.id, Object.freeze({ ...current, state: "PUBLISHED", publishedPostId: post.id, publishedAtMs: now, updatedAtMs: now }));
      this.faults.hit("AFTER_DRAFT_TERMINAL_UPDATE");

      const value: PublishResult = { result: "PUBLISHED", draftId, postId: post.id, snapshotId: snapshot.id };
      this.faults.hit("BEFORE_IDEMPOTENCY_INSERT");
      storeCommandResult(state, { scopeId, operation: "PUBLISH_DRAFT", key: idempotencyKey, requestHash: hash, status: 201, value, resourceId: post.id, eventId: null, createdAtMs: now });
      this.faults.hit("AFTER_IDEMPOTENCY_INSERT");
      this.faults.hit("BEFORE_AUDIT_INSERT");
      const auditId = this.runtime.newId("audit");
      state.audits.set(auditId, Object.freeze({ id: auditId, action: "DRAFT_PUBLISHED", actorId: ownerId, draftId, postId: post.id, snapshotId: snapshot.id, requestId, occurredAtMs: now }));
      this.faults.hit("AFTER_AUDIT_INSERT");
      return { replay: false, status: 201, value };
    });
  }

  private async deriveSnapshot(draft: DraftRecord, now: number): Promise<LayoutSnapshotRecord> {
    const geometry = draft.document.geometry;
    if (!geometry) throw new Error("publishable draft without geometry");
    const snapshotId = this.runtime.newId("snapshot");
    const sides = ["TOP", "RIGHT", "BOTTOM", "LEFT"] as const;
    const walls: SnapshotWall[] = sides.map((side) => Object.freeze({ snapshotWallId: this.runtime.newId("wall"), side, lengthMm: side === "TOP" || side === "BOTTOM" ? geometry.widthMm : geometry.depthMm }));
    const bySide = new Map(walls.map((wall) => [wall.side, wall.snapshotWallId]));
    const structures: SnapshotStructure[] = draft.document.structures.map((item) => Object.freeze({ snapshotStructureId: this.runtime.newId("structure"), kind: item.kind, snapshotWallId: bySide.get(item.wallRef.side)!, side: item.wallRef.side, offsetMm: item.offsetMm, widthMm: item.widthMm, keepClearDepthMm: 800 }));
    const furniture: SnapshotFurniture[] = draft.document.furniture.map((item) => Object.freeze({ snapshotFurnitureId: this.runtime.newId("furniture"), name: item.name.trim(), note: item.note === null ? null : item.note.trim(), widthMm: item.widthMm, depthMm: item.depthMm, placement: Object.freeze({ snapshotFurnitureId: "", ...item.placement }) })).map((item) => Object.freeze({ ...item, placement: Object.freeze({ ...item.placement, snapshotFurnitureId: item.snapshotFurnitureId }) }));
    const geometryHash = await sha256Hex({ snapshotSchemaVersion: 1, geometry } as never);
    return Object.freeze({ id: snapshotId, snapshotSchemaVersion: 1, geometry, geometryHash, walls: Object.freeze(walls), structures: Object.freeze(structures), furniture: Object.freeze(furniture), createdBy: draft.ownerId, createdAtMs: now });
  }

  private projectListItem(state: Tf03MutableState, draft: DraftRecord): DraftListItem {
    if (draft.state === "ACTIVE") return clonePublic({ kind: "ACTIVE_DRAFT", draftId: draft.id, state: "ACTIVE", revision: draft.revision, createdAt: iso(draft.createdAtMs), updatedAt: iso(draft.updatedAtMs), room: draft.document.geometry ? { kind: "RECTANGLE", widthMm: draft.document.geometry.widthMm, depthMm: draft.document.geometry.depthMm } : null, furnitureCount: draft.document.furniture.length, structureCount: draft.document.structures.length, publishable: draft.validation.publishable, issueCount: draft.validation.issues.length + draft.validation.conflicts.length, links: { edit: `/drafts/${draft.id}` } });
    const post = draft.publishedPostId ? state.posts.get(draft.publishedPostId) : undefined;
    if (!post || draft.publishedAtMs === null) throw new Error("corrupt published projection");
    return clonePublic({ kind: "PUBLISHED_DRAFT", draftId: draft.id, state: "PUBLISHED", createdAt: iso(draft.createdAtMs), updatedAt: iso(draft.updatedAtMs), publishedAt: iso(draft.publishedAtMs), publishedPost: { postId: post.id, title: post.title, publishedAt: iso(post.createdAtMs), url: `/posts/${post.id}` } });
  }
}
