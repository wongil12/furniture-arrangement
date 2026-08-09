import { replayBeforeQuota, requestHash, storeCommandResult } from "../drafts/command.js";
import { SignedCursorCodec } from "../drafts/cursor.js";
import {
  Tf03ApiError, clonePublic, iso,
  type CommentRecord, type FeedbackKind, type FeedbackRecord, type LayoutSnapshotRecord, type PostRecord,
  type ReceptionStatus, type Tf03MutableState, type Tf03Runtime, type Tf03Store,
} from "../drafts/model.js";
import type { CommandResponse, Page } from "../drafts/service.js";

const STATUSES = new Set<ReceptionStatus>(["OPEN", "ACKNOWLEDGED", "PLANNED", "DECLINED"]);

/**
 * Structural consumer port for TASK-012's `FeedbackCreationQuota`. Keeping the
 * port local avoids pulling the TF-04 runtime graph into the isolated TF-03
 * production build; `FeedbackCreationQuotaAdapter` satisfies this shape.
 */
export interface FeedbackCreationQuota {
  reserve(kind: "COMMENT" | "PROPOSAL", authorUserId: string): Promise<void>;
}
const NO_FEEDBACK_CREATION_QUOTA: FeedbackCreationQuota = Object.freeze({ reserve: async () => undefined });

export interface FeedbackView { readonly id: string; readonly kind: FeedbackKind; readonly receptionStatus: ReceptionStatus; readonly statusRevision: number; readonly statusChangedAt: string; readonly statusChangedByRole: "POST_AUTHOR" | null; readonly createdAt: string }
export type FeedbackCounts = Readonly<Record<ReceptionStatus, number>>;

export interface PublicSnapshotView {
  readonly id: string;
  readonly snapshotSchemaVersion: 1;
  readonly geometry: LayoutSnapshotRecord["geometry"];
  readonly geometryHash: string;
  readonly walls: LayoutSnapshotRecord["walls"];
  readonly structures: LayoutSnapshotRecord["structures"];
  readonly furniture: LayoutSnapshotRecord["furniture"];
}

export interface PublicPostView {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly author: { readonly id: string; readonly displayName: string };
  readonly snapshot: PublicSnapshotView;
  readonly feedbackCounts: FeedbackCounts;
  readonly links: { readonly comments: string; readonly proposals: string };
  readonly createdAt: string;
}

export interface PublicCommentView {
  readonly id: string;
  readonly body: string;
  readonly author: { readonly id: string; readonly displayName: string };
  readonly feedback: FeedbackView;
}

export interface CreateCommentInput { readonly body: string; readonly publicDisclosureAcknowledged: boolean }

export function isEffectivePublic(state: Tf03MutableState, feedback: FeedbackRecord): boolean {
  return feedback.ownPublic && state.posts.get(feedback.postId)?.ownPublic === true;
}

export function requirePublicPost(state: Tf03MutableState, postId: string): PostRecord {
  const post = state.posts.get(postId);
  if (!post?.ownPublic) throw new Tf03ApiError(404, "RESOURCE_NOT_FOUND", "요청한 리소스를 찾을 수 없습니다.");
  return post;
}

export function requirePublicFeedback(state: Tf03MutableState, postId: string, feedbackId: string, kind?: FeedbackKind): FeedbackRecord {
  requirePublicPost(state, postId);
  const feedback = state.feedback.get(feedbackId);
  if (!feedback || feedback.postId !== postId || (kind !== undefined && feedback.kind !== kind) || !isEffectivePublic(state, feedback)) throw new Tf03ApiError(404, "RESOURCE_NOT_FOUND", "요청한 리소스를 찾을 수 없습니다.");
  return feedback;
}

export function toFeedbackView(feedback: FeedbackRecord): FeedbackView {
  return clonePublic({ id: feedback.id, kind: feedback.kind, receptionStatus: feedback.receptionStatus, statusRevision: feedback.statusRevision, statusChangedAt: iso(feedback.statusChangedAtMs), statusChangedByRole: feedback.statusChangedBy === null ? null : "POST_AUTHOR", createdAt: iso(feedback.createdAtMs) });
}

export function toSnapshotView(snapshot: LayoutSnapshotRecord): PublicSnapshotView {
  if (snapshot.snapshotSchemaVersion !== 1 || snapshot.geometry.version !== 1 || snapshot.geometry.kind !== "RECTANGLE") throw new Tf03ApiError(409, "UNSUPPORTED_GEOMETRY_VERSION", "이 배치 버전을 표시할 수 없습니다.");
  return clonePublic({ id: snapshot.id, snapshotSchemaVersion: snapshot.snapshotSchemaVersion, geometry: snapshot.geometry, geometryHash: snapshot.geometryHash, walls: snapshot.walls, structures: snapshot.structures, furniture: snapshot.furniture });
}

export function publicFeedbackCounts(state: Tf03MutableState, postId: string): FeedbackCounts {
  const counts: Record<ReceptionStatus, number> = { OPEN: 0, ACKNOWLEDGED: 0, PLANNED: 0, DECLINED: 0 };
  for (const feedback of state.feedback.values()) if (feedback.postId === postId && isEffectivePublic(state, feedback)) counts[feedback.receptionStatus] += 1;
  return Object.freeze(counts);
}

function assertStatus(status: ReceptionStatus | null): ReceptionStatus | null {
  if (status !== null && !STATUSES.has(status)) throw new Tf03ApiError(400, "VALIDATION_FAILED", "receptionStatus를 확인해 주세요.");
  return status;
}

function text(value: unknown, maximum: number): string {
  if (typeof value !== "string") throw new Tf03ApiError(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
  const normalized = value.trim();
  if (normalized.length === 0 || Array.from(normalized).length > maximum || /<[^>]*>/u.test(normalized)) throw new Tf03ApiError(422, "VALIDATION_FAILED", "본문을 확인해 주세요.");
  return normalized;
}

export class PostService {
  constructor(
    private readonly store: Tf03Store,
    private readonly runtime: Tf03Runtime,
    private readonly cursors: SignedCursorCodec,
    private readonly feedbackCreationQuota: FeedbackCreationQuota = NO_FEEDBACK_CREATION_QUOTA,
  ) {}

  get(postId: string): PublicPostView {
    const post = requirePublicPost(this.store.state, postId);
    const snapshot = this.store.state.snapshots.get(post.layoutSnapshotId);
    if (!snapshot) throw new Tf03ApiError(409, "SNAPSHOT_INTEGRITY_ERROR", "배치를 표시할 수 없습니다.");
    return clonePublic({ id: post.id, title: post.title, description: post.description, author: { id: post.ownerId, displayName: post.authorDisplayName }, snapshot: toSnapshotView(snapshot), feedbackCounts: publicFeedbackCounts(this.store.state, post.id), links: { comments: `/posts/${post.id}/comments`, proposals: `/posts/${post.id}/proposals` }, createdAt: iso(post.createdAtMs) });
  }

  directSnapshot(): never {
    throw new Tf03ApiError(404, "RESOURCE_NOT_FOUND", "요청한 리소스를 찾을 수 없습니다.");
  }

  listComments(postId: string, receptionStatus: ReceptionStatus | null = null, cursor: string | null = null, limit = 20): Page<PublicCommentView> {
    const status = assertStatus(receptionStatus);
    requirePublicPost(this.store.state, postId);
    const after = this.readCursor(cursor, "COMMENT", postId, status, limit);
    const rows = [...this.store.state.comments.values()].map((comment) => ({ comment, feedback: this.store.state.feedback.get(comment.feedbackId) })).filter((row): row is { comment: CommentRecord; feedback: FeedbackRecord } => row.feedback !== undefined && row.feedback.postId === postId && row.feedback.kind === "COMMENT" && isEffectivePublic(this.store.state, row.feedback) && (status === null || row.feedback.receptionStatus === status))
      .sort((left, right) => left.feedback.createdAtMs - right.feedback.createdAtMs || left.comment.id.localeCompare(right.comment.id))
      .filter((row) => !after || row.feedback.createdAtMs > after.createdAtMs || (row.feedback.createdAtMs === after.createdAtMs && row.comment.id > after.id));
    const selected = rows.slice(0, limit + 1);
    const pageRows = selected.slice(0, limit);
    const data = pageRows.map(({ comment, feedback }) => {
      return clonePublic({ id: comment.id, body: comment.body, author: { id: feedback.authorId, displayName: feedback.authorDisplayName }, feedback: toFeedbackView(feedback) });
    });
    const last = pageRows.at(-1);
    const nextCursor = selected.length > limit && last ? this.cursors.encode({ k: "public-child", resource: "COMMENT", post: postId, status: status ?? "ALL", at: last.feedback.createdAtMs, id: last.comment.id }) : null;
    return { data, nextCursor, limit };
  }

  async createComment(authorId: string, authorDisplayName: string, postId: string, input: CreateCommentInput, idempotencyKey: string): Promise<CommandResponse<{ readonly commentId: string; readonly feedback: FeedbackView }>> {
    if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).sort().join(",") !== "body,publicDisclosureAcknowledged") throw new Tf03ApiError(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
    const body = text(input.body, 1_000);
    if (input.publicDisclosureAcknowledged !== true) throw new Tf03ApiError(422, "PUBLIC_DISCLOSURE_REQUIRED", "공개 고지를 확인해 주세요.");
    const hash = requestHash({ postId, body, publicDisclosureAcknowledged: true });
    const scopeId = `user:${authorId}`;
    return replayBeforeQuota(this.store, scopeId, "CREATE_COMMENT", idempotencyKey, hash, () => this.feedbackCreationQuota.reserve("COMMENT", authorId), (state) => {
      requirePublicPost(state, postId);
      const now = this.runtime.now();
      const feedback: FeedbackRecord = Object.freeze({ id: this.runtime.newId("feedback"), postId, authorId, authorDisplayName, kind: "COMMENT", receptionStatus: "OPEN", statusRevision: 0, statusChangedAtMs: now, statusChangedBy: null, publicDisclosurePolicyVersion: this.runtime.publicDisclosurePolicyVersion, publicDisclosureAcknowledgedAtMs: now, createdAtMs: now, ownPublic: true });
      const comment: CommentRecord = Object.freeze({ id: this.runtime.newId("comment"), feedbackId: feedback.id, body });
      state.feedback.set(feedback.id, feedback);
      state.comments.set(comment.id, comment);
      const value = { commentId: comment.id, feedback: toFeedbackView(feedback) };
      storeCommandResult(state, { scopeId, operation: "CREATE_COMMENT", key: idempotencyKey, requestHash: hash, status: 201, value, resourceId: comment.id, eventId: null, createdAtMs: now });
      return { replay: false, status: 201, value };
    });
  }

  private readCursor(cursor: string | null, resource: FeedbackKind, postId: string, status: ReceptionStatus | null, limit: number): { readonly createdAtMs: number; readonly id: string } | null {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20) throw new Tf03ApiError(400, "VALIDATION_FAILED", "limit을 확인해 주세요.");
    if (cursor === null) return null;
    const value = this.cursors.decode(cursor);
    if (value.k !== "public-child" || value.resource !== resource || value.post !== postId || value.status !== (status ?? "ALL") || typeof value.at !== "number" || !Number.isSafeInteger(value.at) || typeof value.id !== "string") throw new Tf03ApiError(400, "INVALID_CURSOR", "cursor를 확인해 주세요.");
    return { createdAtMs: value.at, id: value.id };
  }
}

export { assertStatus, text };
