import { validateDraftDocumentV1, type DraftDocumentV1 } from "@furniture-arrangement/domain/browser";
import { replayBeforeQuota, requestHash, storeCommandResult } from "../drafts/command.js";
import { SignedCursorCodec } from "../drafts/cursor.js";
import {
  Tf03ApiError, clonePublic, iso,
  type FeedbackRecord, type LayoutSnapshotRecord, type Placement, type ProposalRecord, type ReceptionStatus, type Rotation, type Tf03Runtime, type Tf03Store,
} from "../drafts/model.js";
import type { CommandResponse, Page } from "../drafts/service.js";
import { assertStatus, isEffectivePublic, requirePublicFeedback, requirePublicPost, text, toFeedbackView, toSnapshotView, type FeedbackView, type PublicSnapshotView } from "../posts/service.js";
import { NO_PROPOSAL_FAULTS, type ProposalFaultInjector } from "./fault.js";
import type { FeedbackCreationQuota } from "../posts/service.js";

const NO_FEEDBACK_CREATION_QUOTA: FeedbackCreationQuota = Object.freeze({ reserve: async () => undefined });

export interface ProposalPlacementInput { readonly snapshotFurnitureId: string; readonly xMm: number; readonly yMm: number; readonly rotation: Rotation }
export interface CreateProposalInput {
  readonly baseLayoutSnapshotId: string;
  readonly description: string;
  readonly placements: readonly ProposalPlacementInput[];
  readonly publicDisclosureAcknowledged: boolean;
  readonly unchangedProposalAcknowledged: boolean;
}

export interface PublicProposalListItem {
  readonly id: string;
  readonly description: string;
  readonly baseLayoutSnapshotId: string;
  readonly author: { readonly id: string; readonly displayName: string };
  readonly feedback: FeedbackView;
  readonly createdAt: string;
  readonly url: string;
}

export interface PublicProposalView extends PublicProposalListItem {
  readonly post: { readonly id: string; readonly title: string; readonly description: string };
  readonly snapshot: PublicSnapshotView;
  readonly placements: readonly Placement[];
  readonly comparisonUrl: string;
}

function validatePlacementShape(input: unknown): asserts input is ProposalPlacementInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Tf03ApiError(400, "VALIDATION_FAILED", "placement를 확인해 주세요.");
  const value = input as Record<string, unknown>;
  const keys = Object.keys(value).sort();
  if (keys.join(",") !== "rotation,snapshotFurnitureId,xMm,yMm" || typeof value.snapshotFurnitureId !== "string" || value.snapshotFurnitureId.length === 0 || !Number.isSafeInteger(value.xMm) || !Number.isSafeInteger(value.yMm) || ![0, 90, 180, 270].includes(value.rotation as number)) throw new Tf03ApiError(400, "VALIDATION_FAILED", "placement를 확인해 주세요.");
}

function validateProposal(snapshot: LayoutSnapshotRecord, input: CreateProposalInput): { readonly description: string; readonly placements: readonly Placement[]; readonly allUnchanged: boolean } {
  if (input.baseLayoutSnapshotId !== snapshot.id) throw new Tf03ApiError(422, "BASE_SNAPSHOT_MISMATCH", "기준 배치를 확인해 주세요.");
  const description = text(input.description, 2_000);
  if (!Array.isArray(input.placements)) throw new Tf03ApiError(400, "VALIDATION_FAILED", "placement를 확인해 주세요.");
  for (const placement of input.placements) validatePlacementShape(placement);
  const ids = input.placements.map((item) => item.snapshotFurnitureId);
  const expected = snapshot.furniture.map((item) => item.snapshotFurnitureId).sort();
  const actual = [...ids].sort();
  if (new Set(ids).size !== ids.length || expected.length !== actual.length || expected.some((id, index) => id !== actual[index])) throw new Tf03ApiError(422, "PLACEMENT_SET_MISMATCH", "모든 가구 배치를 정확히 한 번 보내 주세요.");
  const placementMap = new Map(input.placements.map((item) => [item.snapshotFurnitureId, item]));
  const furniture = snapshot.furniture.map((item) => ({ draftFurnitureId: item.snapshotFurnitureId, name: item.name, note: item.note, widthMm: item.widthMm, depthMm: item.depthMm, placement: placementMap.get(item.snapshotFurnitureId)! }));
  const document: DraftDocumentV1 = { snapshotSchemaVersion: 1, geometry: snapshot.geometry, structures: snapshot.structures.map((item) => ({ draftStructureId: item.snapshotStructureId, kind: item.kind, wallRef: { kind: "RECTANGLE_SIDE", side: item.side }, offsetMm: item.offsetMm, widthMm: item.widthMm })), furniture, publication: { title: "proposal", description: "" } };
  const validation = validateDraftDocumentV1(document);
  if (!validation.publishable) throw new Tf03ApiError(422, "VALIDATION_FAILED", "유효하지 않은 재배치입니다.", undefined, validation.conflicts);
  const placements = snapshot.furniture.map((item) => Object.freeze({ snapshotFurnitureId: item.snapshotFurnitureId, xMm: placementMap.get(item.snapshotFurnitureId)!.xMm, yMm: placementMap.get(item.snapshotFurnitureId)!.yMm, rotation: placementMap.get(item.snapshotFurnitureId)!.rotation }));
  const allUnchanged = snapshot.furniture.every((item) => {
    const proposed = placementMap.get(item.snapshotFurnitureId)!;
    return proposed.xMm === item.placement.xMm && proposed.yMm === item.placement.yMm && proposed.rotation === item.placement.rotation;
  });
  if (allUnchanged && input.unchangedProposalAcknowledged !== true) throw new Tf03ApiError(422, "UNCHANGED_PROPOSAL_ACKNOWLEDGEMENT_REQUIRED", "변경 없는 제안임을 확인해 주세요.");
  return { description, placements: Object.freeze(placements), allUnchanged };
}

export class ProposalService {
  constructor(
    private readonly store: Tf03Store,
    private readonly runtime: Tf03Runtime,
    private readonly cursors: SignedCursorCodec,
    private readonly faults: ProposalFaultInjector = NO_PROPOSAL_FAULTS,
    private readonly feedbackCreationQuota: FeedbackCreationQuota = NO_FEEDBACK_CREATION_QUOTA,
  ) {}

  async create(authorId: string, authorDisplayName: string, postId: string, input: CreateProposalInput, idempotencyKey: string): Promise<CommandResponse<{ readonly proposalId: string; readonly feedback: FeedbackView }>> {
    if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).sort().join(",") !== "baseLayoutSnapshotId,description,placements,publicDisclosureAcknowledged,unchangedProposalAcknowledged") throw new Tf03ApiError(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
    if (input.publicDisclosureAcknowledged !== true) throw new Tf03ApiError(422, "PUBLIC_DISCLOSURE_REQUIRED", "공개 고지를 확인해 주세요.");
    const hash = requestHash({ postId, baseLayoutSnapshotId: input.baseLayoutSnapshotId, description: input.description.trim(), placements: input.placements as never, publicDisclosureAcknowledged: true, unchangedProposalAcknowledged: input.unchangedProposalAcknowledged });
    const scopeId = `user:${authorId}`;
    return replayBeforeQuota(this.store, scopeId, "CREATE_PROPOSAL", idempotencyKey, hash, () => this.feedbackCreationQuota.reserve("PROPOSAL", authorId), (state) => {
      const post = requirePublicPost(state, postId);
      const snapshot = state.snapshots.get(post.layoutSnapshotId);
      if (!snapshot) throw new Tf03ApiError(409, "SNAPSHOT_INTEGRITY_ERROR", "기준 배치를 확인할 수 없습니다.");
      const validated = validateProposal(snapshot, input);
      const now = this.runtime.now();
      const feedback: FeedbackRecord = Object.freeze({ id: this.runtime.newId("feedback"), postId, authorId, authorDisplayName, kind: "PROPOSAL", receptionStatus: "OPEN", statusRevision: 0, statusChangedAtMs: now, statusChangedBy: null, publicDisclosurePolicyVersion: this.runtime.publicDisclosurePolicyVersion, publicDisclosureAcknowledgedAtMs: now, createdAtMs: now, ownPublic: true });
      state.feedback.set(feedback.id, feedback);
      this.faults.hit("AFTER_FEEDBACK_INSERT");
      const proposal: ProposalRecord = Object.freeze({ id: this.runtime.newId("proposal"), feedbackId: feedback.id, postId, baseLayoutSnapshotId: snapshot.id, description: validated.description, placements: Object.freeze([]), createdAtMs: now });
      state.proposals.set(proposal.id, proposal);
      this.faults.hit("AFTER_PROPOSAL_INSERT");
      state.proposals.set(proposal.id, Object.freeze({ ...proposal, placements: validated.placements }));
      this.faults.hit("AFTER_PLACEMENTS_INSERT");
      const value = { proposalId: proposal.id, feedback: toFeedbackView(feedback) };
      storeCommandResult(state, { scopeId, operation: "CREATE_PROPOSAL", key: idempotencyKey, requestHash: hash, status: 201, value, resourceId: proposal.id, eventId: null, createdAtMs: now });
      this.faults.hit("AFTER_IDEMPOTENCY_INSERT");
      return { replay: false, status: 201, value };
    });
  }

  list(postId: string, receptionStatus: ReceptionStatus | null = null, cursor: string | null = null, limit = 20): Page<PublicProposalListItem> {
    const status = assertStatus(receptionStatus);
    requirePublicPost(this.store.state, postId);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20) throw new Tf03ApiError(400, "VALIDATION_FAILED", "limit을 확인해 주세요.");
    let after: { readonly createdAtMs: number; readonly id: string } | null = null;
    if (cursor !== null) {
      const value = this.cursors.decode(cursor);
      if (value.k !== "public-child" || value.resource !== "PROPOSAL" || value.post !== postId || value.status !== (status ?? "ALL") || typeof value.at !== "number" || !Number.isSafeInteger(value.at) || typeof value.id !== "string") throw new Tf03ApiError(400, "INVALID_CURSOR", "cursor를 확인해 주세요.");
      after = { createdAtMs: value.at, id: value.id };
    }
    const rows = [...this.store.state.proposals.values()].map((proposal) => ({ proposal, feedback: this.store.state.feedback.get(proposal.feedbackId) })).filter((row): row is { proposal: ProposalRecord; feedback: FeedbackRecord } => row.feedback !== undefined && row.proposal.postId === postId && row.feedback.kind === "PROPOSAL" && isEffectivePublic(this.store.state, row.feedback) && (status === null || row.feedback.receptionStatus === status)).sort((left, right) => left.feedback.createdAtMs - right.feedback.createdAtMs || left.proposal.id.localeCompare(right.proposal.id)).filter((row) => !after || row.feedback.createdAtMs > after.createdAtMs || (row.feedback.createdAtMs === after.createdAtMs && row.proposal.id > after.id));
    const selected = rows.slice(0, limit + 1);
    const pageRows = selected.slice(0, limit);
    const data = pageRows.map(({ feedback }) => this.listItem(postId, feedback));
    const last = pageRows.at(-1);
    const nextCursor = selected.length > limit && last ? this.cursors.encode({ k: "public-child", resource: "PROPOSAL", post: postId, status: status ?? "ALL", at: last.feedback.createdAtMs, id: last.proposal.id }) : null;
    return { data, nextCursor, limit };
  }

  get(postId: string, proposalId: string): PublicProposalView {
    const post = requirePublicPost(this.store.state, postId);
    const proposal = this.store.state.proposals.get(proposalId);
    if (!proposal || proposal.postId !== postId) throw new Tf03ApiError(404, "RESOURCE_NOT_FOUND", "요청한 리소스를 찾을 수 없습니다.");
    const feedback = requirePublicFeedback(this.store.state, postId, proposal.feedbackId, "PROPOSAL");
    const snapshot = this.store.state.snapshots.get(post.layoutSnapshotId);
    if (!snapshot || proposal.baseLayoutSnapshotId !== snapshot.id) throw new Tf03ApiError(409, "COMPARISON_INTEGRITY_ERROR", "제안을 표시할 수 없습니다.");
    return clonePublic({ ...this.listItem(postId, feedback), post: { id: post.id, title: post.title, description: post.description }, snapshot: toSnapshotView(snapshot), placements: proposal.placements, comparisonUrl: `/posts/${postId}/proposals/${proposalId}/comparison` });
  }

  private listItem(postId: string, feedback: FeedbackRecord): PublicProposalListItem {
    const proposal = [...this.store.state.proposals.values()].find((item) => item.feedbackId === feedback.id && item.postId === postId);
    if (!proposal) throw new Tf03ApiError(409, "CONTENT_INTEGRITY_ERROR", "제안을 표시할 수 없습니다.");
    return clonePublic({ id: proposal.id, description: proposal.description, baseLayoutSnapshotId: proposal.baseLayoutSnapshotId, author: { id: feedback.authorId, displayName: feedback.authorDisplayName }, feedback: toFeedbackView(feedback), createdAt: iso(feedback.createdAtMs), url: `/posts/${postId}/proposals/${proposal.id}` });
  }
}

export { validateProposal };
