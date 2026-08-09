import { ApiFault, notFound, type Principal } from "../ops/index.js";
import { requestHash, validateIdempotencyKey, type IdempotencyExecutor } from "../safety/idempotency.js";

export type FeedbackKind = "COMMENT" | "PROPOSAL";
export type ReceptionStatus = "OPEN" | "ACKNOWLEDGED" | "PLANNED" | "DECLINED";

export interface FeedbackState {
  readonly id: string;
  readonly postId: string;
  readonly postOwnerId: string;
  readonly authorId: string;
  readonly kind: FeedbackKind;
  readonly receptionStatus: ReceptionStatus;
  readonly statusRevision: number;
  readonly statusChangedAtMs: number;
  readonly statusChangedBy: string | null;
  readonly createdAtMs: number;
  readonly parentPublic: boolean;
  readonly ownPublic: boolean;
}

export interface FeedbackView {
  readonly id: string;
  readonly kind: FeedbackKind;
  readonly receptionStatus: ReceptionStatus;
  readonly statusRevision: number;
  readonly statusChangedAt: string;
  readonly statusChangedByRole: "POST_AUTHOR" | null;
  readonly createdAt: string;
}

export type FeedbackCounts = Readonly<Record<ReceptionStatus, number>>;

export interface UpdateFeedbackResult {
  readonly result: "UPDATED" | "NO_CHANGE";
  readonly feedback: FeedbackView;
  readonly eventId: string | null;
  readonly postFeedbackCounts: FeedbackCounts;
}

export interface FeedbackCommandStore {
  loadForUpdate(postId: string, feedbackId: string): Promise<FeedbackState | null>;
  updateStatus(feedbackId: string, status: ReceptionStatus, actorId: string, requestId: string): Promise<{ readonly state: FeedbackState; readonly eventId: string }>;
  publicCounts(postId: string): Promise<FeedbackCounts>;
}

export interface FeedbackTransactionRunner {
  transaction<Result>(command: (store: FeedbackCommandStore) => Promise<Result>): Promise<Result>;
}

export interface FeedbackStatusCommand {
  readonly principal: Principal;
  readonly postId: string;
  readonly feedbackId: string;
  readonly desiredStatus: ReceptionStatus;
  readonly expectedStatusRevision: number;
  readonly idempotencyKey: string;
  readonly requestId: string;
}

const RECEPTION_STATUSES = new Set<ReceptionStatus>(["OPEN", "ACKNOWLEDGED", "PLANNED", "DECLINED"]);

function toView(state: FeedbackState): FeedbackView {
  return {
    id: state.id,
    kind: state.kind,
    receptionStatus: state.receptionStatus,
    statusRevision: state.statusRevision,
    statusChangedAt: new Date(state.statusChangedAtMs).toISOString(),
    statusChangedByRole: state.statusChangedBy === null ? null : "POST_AUTHOR",
    createdAt: new Date(state.createdAtMs).toISOString(),
  };
}

export function buildFeedbackHeader(input: { readonly id: string; readonly postId: string; readonly authorId: string; readonly postOwnerId: string; readonly kind: FeedbackKind; readonly nowMs: number }): FeedbackState {
  return Object.freeze({
    ...input,
    receptionStatus: "OPEN",
    statusRevision: 0,
    statusChangedAtMs: input.nowMs,
    statusChangedBy: null,
    createdAtMs: input.nowMs,
    parentPublic: true,
    ownPublic: true,
  });
}

export class FeedbackService {
  constructor(private readonly transactions: FeedbackTransactionRunner, private readonly idempotency: IdempotencyExecutor) {}

  async updateStatus(command: FeedbackStatusCommand): Promise<{ readonly replay: boolean; readonly value: UpdateFeedbackResult }> {
    validateIdempotencyKey(command.idempotencyKey);
    if (!RECEPTION_STATUSES.has(command.desiredStatus) || !Number.isSafeInteger(command.expectedStatusRevision) || command.expectedStatusRevision < 0) {
      throw new ApiFault(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
    }
    const hash = requestHash({
      postId: command.postId,
      feedbackId: command.feedbackId,
      status: command.desiredStatus,
      expectedStatusRevision: command.expectedStatusRevision,
    });
    const outcome = await this.idempotency.run({
      scopeId: `user:${command.principal.userId}`,
      operation: "UPDATE_FEEDBACK_STATUS",
      key: command.idempotencyKey,
      requestHash: hash,
      execute: async () => {
        const result = await this.transactions.transaction(async (store) => {
          const current = await store.loadForUpdate(command.postId, command.feedbackId);
          if (!current || current.postId !== command.postId || !current.parentPublic || !current.ownPublic) throw notFound();
          if (current.postOwnerId !== command.principal.userId) throw new ApiFault(403, "FORBIDDEN", "이 작업을 수행할 권한이 없습니다.");
          if (current.statusRevision !== command.expectedStatusRevision) {
            const counts = await store.publicCounts(command.postId);
            throw new ApiFault(409, "FEEDBACK_STATUS_REVISION_CONFLICT", "다른 변경이 먼저 반영되었습니다.", {
              safeDetails: { currentFeedback: toView(current), postFeedbackCounts: counts },
            });
          }
          if (current.receptionStatus === command.desiredStatus) {
            return { result: "NO_CHANGE" as const, feedback: toView(current), eventId: null, postFeedbackCounts: await store.publicCounts(command.postId) };
          }
          const updated = await store.updateStatus(current.id, command.desiredStatus, command.principal.userId, command.requestId);
          if (!updated.state.parentPublic || !updated.state.ownPublic) throw notFound();
          return { result: "UPDATED" as const, feedback: toView(updated.state), eventId: updated.eventId, postFeedbackCounts: await store.publicCounts(command.postId) };
        });
        return {
          result,
          resultStatus: 200,
          resultCode: result.result,
          resourceId: command.feedbackId,
          eventId: result.eventId,
        };
      },
    });
    return { replay: outcome.replay, value: outcome.record.result };
  }
}
