import { ApiFault, dependencyUnavailable, notFound, requireOpsRole, requirePrincipal, type Principal } from "../ops/index.js";
import { ChallengeVerifier } from "./challenge.js";
import { requestHash, TransactionalIdempotencyExecutor, validateIdempotencyKey, type IdempotencyExecutor } from "./idempotency.js";
import type { AnonymousMarkerProvider, ClientAddressResolver } from "./proxy.js";
import { QuotaService } from "./quota.js";
import type { AuditEvent, CachePurger, ContentPointer, ReportRecord, ReportStatus, SafetyCommandStore, SafetyTransactionRunner } from "./store.js";
import { normalizePlainText, normalizeWithdrawReason, type WithdrawReason } from "./text.js";

const REPORT_REASONS = new Set(["PERSONAL_INFORMATION", "HARASSMENT", "SPAM", "UNSAFE_CONTENT", "COPYRIGHT", "OTHER"]);
const TAKEDOWN_REASONS = new Set(["PERSONAL_INFORMATION", "HARASSMENT", "SPAM", "UNSAFE_CONTENT", "LEGAL_REQUEST", "POLICY_VIOLATION", "OTHER"]);

export interface CommandResult<Result> { readonly replay: boolean; readonly value: Result }

async function purgeWithAlert(purger: CachePurger, target: ContentPointer, audit: (action: "PUBLIC_CACHE_PURGE_FAILED") => Promise<unknown>): Promise<void> {
  try {
    await purger.purge(target);
  } catch {
    // DB visibility remains authoritative. A separate committed alert is best-effort.
    await audit("PUBLIC_CACHE_PURGE_FAILED").catch(() => undefined);
  }
}

export class WithdrawalService {
  private readonly idempotency: IdempotencyExecutor;
  constructor(private readonly transactions: SafetyTransactionRunner, _legacyIdempotency: IdempotencyExecutor, private readonly purger: CachePurger) {
    this.idempotency = new TransactionalIdempotencyExecutor(transactions);
  }

  async withdraw(input: { readonly principal: Principal | null; readonly target: ContentPointer; readonly reasonCode: WithdrawReason; readonly note?: string | null; readonly idempotencyKey?: string; readonly requestId: string }): Promise<CommandResult<{ readonly result: "WITHDRAWN" | "ALREADY_WITHDRAWN"; readonly target: ContentPointer }>> {
    const principal = requirePrincipal(input.principal);
    const key = validateIdempotencyKey(input.idempotencyKey);
    const reason = normalizeWithdrawReason(input.reasonCode, input.note);
    const hash = requestHash({ target: { type: input.target.type, id: input.target.id, postId: input.target.postId }, reasonCode: reason.reasonCode, reasonNote: reason.reasonNote });
    const outcome = await this.idempotency.run({
      scopeId: `user:${principal.userId}`,
      operation: `WITHDRAW_${input.target.type}`,
      key,
      requestHash: hash,
      execute: async () => {
        const result = await this.transactions.transaction(async (store) => {
          const target = await store.loadContent(input.target);
          if (!target || target.postId !== input.target.postId) throw notFound();
          const existing = await store.findWithdrawal(input.target);
          if (existing) {
            if (existing.actorId !== principal.userId) throw notFound();
            return { result: "ALREADY_WITHDRAWN" as const, target: input.target, eventId: existing.id };
          }
          if (!target.parentPublic || !target.ownPublic) throw notFound();
          if (target.authorId !== principal.userId) throw new ApiFault(403, "FORBIDDEN", "이 작업을 수행할 권한이 없습니다.");
          const fact = await store.insertWithdrawal({ target: input.target, actorId: principal.userId, reasonCode: reason.reasonCode, reasonNote: reason.reasonNote, requestId: input.requestId });
          const audit = await store.insertAudit({
            action: "CONTENT_WITHDRAWN_BY_AUTHOR", actorType: "USER", actorId: principal.userId, target: input.target,
            reasonCode: reason.reasonCode, reasonNote: reason.reasonNote, requestId: input.requestId, idempotencyRecordId: null,
            policyVersion: 1, retentionPolicyVersion: null, metadata: { parentPostId: input.target.postId },
          });
          return { result: "WITHDRAWN" as const, target: input.target, eventId: audit.id, factId: fact.id };
        });
        return { result: { result: result.result, target: result.target }, resultStatus: 200, resultCode: result.result, resourceId: result.factId ?? null, eventId: result.eventId };
      },
    });
    if (!outcome.replay && outcome.record.result.result === "WITHDRAWN") {
      await purgeWithAlert(this.purger, input.target, async () => this.transactions.transaction((store) => store.insertAudit({
        action: "PUBLIC_CACHE_PURGE_FAILED", actorType: "SYSTEM", actorId: null, target: input.target, reasonCode: null, reasonNote: null,
        requestId: input.requestId, idempotencyRecordId: null, policyVersion: 1, retentionPolicyVersion: null, metadata: { parentPostId: input.target.postId },
      })));
    }
    return { replay: outcome.replay, value: outcome.record.result };
  }
}

export class TakedownService {
  private readonly idempotency: IdempotencyExecutor;
  constructor(private readonly transactions: SafetyTransactionRunner, _legacyIdempotency: IdempotencyExecutor, private readonly purger: CachePurger) {
    this.idempotency = new TransactionalIdempotencyExecutor(transactions);
  }

  async takedown(input: { readonly principal: Principal | null; readonly target: ContentPointer; readonly reasonCode: string; readonly note?: string | null; readonly idempotencyKey?: string; readonly requestId: string }): Promise<CommandResult<{ readonly result: "TAKEN_DOWN" | "ALREADY_TAKEN_DOWN"; readonly auditEventId: string }>> {
    const principal = requireOpsRole(input.principal, ["MODERATOR"]); // role before target lookup
    const key = validateIdempotencyKey(input.idempotencyKey);
    if (!TAKEDOWN_REASONS.has(input.reasonCode)) throw new ApiFault(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
    const note = input.note === null || input.note === undefined ? null : normalizePlainText(input.note, 500, { allowEmpty: false });
    const hash = requestHash({ target: { type: input.target.type, id: input.target.id, postId: input.target.postId }, reasonCode: input.reasonCode, note });
    const outcome = await this.idempotency.run({
      scopeId: `user:${principal.userId}`, operation: "TAKEDOWN_CONTENT", key, requestHash: hash,
      execute: async () => {
        const result = await this.transactions.transaction(async (store) => {
          const target = await store.loadContent(input.target);
          if (!target || target.postId !== input.target.postId) throw notFound();
          const existing = await store.findTakedown(input.target);
          if (existing) return { result: "ALREADY_TAKEN_DOWN" as const, auditEventId: existing.auditEventId, resourceId: existing.id };
          const audit = await store.insertAudit({
            action: "CONTENT_TAKEN_DOWN", actorType: "MODERATOR", actorId: principal.userId, target: input.target,
            reasonCode: input.reasonCode, reasonNote: null, requestId: input.requestId, idempotencyRecordId: null,
            policyVersion: 1, retentionPolicyVersion: null, metadata: { parentPostId: input.target.postId },
          });
          const fact = await store.insertTakedown({ target: input.target, actorId: principal.userId, reasonCode: input.reasonCode, note, auditEventId: audit.id, requestId: input.requestId });
          return { result: "TAKEN_DOWN" as const, auditEventId: audit.id, resourceId: fact.id };
        });
        return { result: { result: result.result, auditEventId: result.auditEventId }, resultStatus: 200, resultCode: result.result, resourceId: result.resourceId, eventId: result.auditEventId };
      },
    });
    if (!outcome.replay && outcome.record.result.result === "TAKEN_DOWN") {
      await purgeWithAlert(this.purger, input.target, async () => this.transactions.transaction((store) => store.insertAudit({
        action: "PUBLIC_CACHE_PURGE_FAILED", actorType: "SYSTEM", actorId: null, target: input.target, reasonCode: null, reasonNote: null,
        requestId: input.requestId, idempotencyRecordId: null, policyVersion: 1, retentionPolicyVersion: null, metadata: { parentPostId: input.target.postId },
      })));
    }
    return { replay: outcome.replay, value: outcome.record.result };
  }
}

export class ReportService {
  private readonly idempotency: IdempotencyExecutor;
  constructor(
    private readonly transactions: SafetyTransactionRunner,
    _legacyIdempotency: IdempotencyExecutor,
    private readonly quota: QuotaService,
    private readonly challenges: ChallengeVerifier,
    private readonly proxy: ClientAddressResolver,
    private readonly markers: AnonymousMarkerProvider,
    private readonly clock: () => number = Date.now,
  ) { this.idempotency = new TransactionalIdempotencyExecutor(transactions, clock); }

  async create(input: { readonly principal: Principal | null; readonly target: ContentPointer; readonly reasonCode: string; readonly details?: string | null; readonly challengeToken?: string; readonly peerAddress: string; readonly xForwardedFor?: string; readonly idempotencyKey?: string; readonly requestId: string }): Promise<CommandResult<{ readonly reportId: string; readonly status: "OPEN"; readonly revision: 0 }>> {
    const key = validateIdempotencyKey(input.idempotencyKey);
    if (!REPORT_REASONS.has(input.reasonCode)) throw new ApiFault(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
    const details = input.details === null || input.details === undefined ? null : normalizePlainText(input.details, 500, { allowEmpty: false });
    const challenge = input.principal ? null : await this.challenges.verifyStructure(input.challengeToken);
    const scopeId = input.principal ? `user:${input.principal.userId}` : challenge!.scopeId;
    const hash = requestHash({ scopeId, target: { type: input.target.type, id: input.target.id, postId: input.target.postId }, reasonCode: input.reasonCode, details }); // token intentionally excluded
    const outcome = await this.idempotency.run({
      scopeId, operation: "CREATE_REPORT", key, requestHash: hash,
      execute: async () => {
        let markerScopes: readonly string[] | null = null;
        if (challenge) {
          const alreadyClaimed = await this.transactions.transaction((store) => store.hasAnonymousChallengeClaim(challenge.issuerHash, challenge.jtiHash));
          if (alreadyClaimed) throw new ApiFault(403, "CHALLENGE_ALREADY_USED", "이미 사용된 신고 확인입니다.");
          this.challenges.requireCurrent(challenge);
          let markerSet;
          try {
            const ip = this.proxy.resolve(input.peerAddress, input.xForwardedFor);
            markerSet = this.markers.markers(ip, this.clock());
          } catch (error) {
            if (error instanceof ApiFault) throw error;
            throw dependencyUnavailable("SAFETY_DEPENDENCY_UNAVAILABLE");
          }
          markerScopes = [markerSet.current, markerSet.previous];
          await this.quota.reserve("CREATE_ANON_REPORT", markerScopes);
        } else {
          await this.quota.reserve("CREATE_AUTH_REPORT", [scopeId]);
        }
        const report = await this.transactions.transaction(async (store) => {
          const target = await store.loadContent(input.target);
          if (!target || target.postId !== input.target.postId || !target.parentPublic || !target.ownPublic) throw notFound();
          if (challenge) {
            const claimed = await store.claimAnonymousChallenge(challenge.issuerHash, challenge.jtiHash, this.clock() + 86_400_000);
            if (!claimed) throw new ApiFault(403, "CHALLENGE_ALREADY_USED", "이미 사용된 신고 확인입니다.");
          }
          const created = await store.insertReport({
            reporterUserId: input.principal?.userId ?? null,
            anonymousScopeId: challenge?.scopeId ?? null,
            target: input.target,
            reasonCode: input.reasonCode,
            details,
          });
          await store.insertAudit({
            action: "REPORT_CREATED", actorType: input.principal ? "USER" : "ANONYMOUS", actorId: input.principal?.userId ?? null,
            target: input.target, reasonCode: input.reasonCode, reasonNote: null, requestId: input.requestId, idempotencyRecordId: null,
            policyVersion: 1, retentionPolicyVersion: null, metadata: { reportId: created.id, parentPostId: input.target.postId },
          });
          return created;
        });
        return { result: { reportId: report.id, status: "OPEN" as const, revision: 0 as const }, resultStatus: 201, resultCode: "CREATED", resourceId: report.id, eventId: null };
      },
    });
    return { replay: outcome.replay, value: outcome.record.result };
  }
}

function reportProjection(report: ReportRecord, callerId: string): { readonly id: string; readonly status: ReportStatus; readonly revision: number; readonly assignedToCaller: boolean } {
  return { id: report.id, status: report.status, revision: report.revision, assignedToCaller: report.assignedModeratorId === callerId };
}

export class ReportOperationsService {
  private readonly idempotency: IdempotencyExecutor;
  constructor(private readonly transactions: SafetyTransactionRunner, _legacyIdempotency: IdempotencyExecutor) {
    this.idempotency = new TransactionalIdempotencyExecutor(transactions);
  }

  async updateStatus(input: { readonly principal: Principal | null; readonly reportId: string; readonly status: ReportStatus; readonly expectedRevision: number; readonly resolutionNote?: string | null; readonly linkedTakedownAuditId?: string | null; readonly idempotencyKey?: string; readonly requestId: string }): Promise<CommandResult<{ readonly result: "UPDATED" | "NO_CHANGE"; readonly report: ReturnType<typeof reportProjection>; readonly eventId: string | null }>> {
    const principal = requireOpsRole(input.principal, ["MODERATOR"]);
    const key = validateIdempotencyKey(input.idempotencyKey);
    const resolutionNote = input.resolutionNote === null || input.resolutionNote === undefined ? null : normalizePlainText(input.resolutionNote, 500, { allowEmpty: false });
    const linkedAuditId = input.linkedTakedownAuditId ?? null;
    const hash = requestHash({ reportId: input.reportId, status: input.status, expectedRevision: input.expectedRevision, resolutionNote, linkedTakedownAuditId: linkedAuditId });
    const outcome = await this.idempotency.run({
      scopeId: `user:${principal.userId}`, operation: "UPDATE_REPORT_STATUS", key, requestHash: hash,
      execute: async () => {
        const result = await this.transactions.transaction(async (store) => {
          const current = await store.loadReportForUpdate(input.reportId);
          if (!current) throw notFound();
          if (current.revision !== input.expectedRevision) throw new ApiFault(409, "REPORT_REVISION_CONFLICT", "다른 변경이 먼저 반영되었습니다.", { safeDetails: { current: reportProjection(current, principal.userId) } });
          if (current.status === input.status) {
            if (current.status === "REVIEWING" && current.assignedModeratorId !== principal.userId) throw new ApiFault(403, "REPORT_ASSIGNED_TO_OTHER", "다른 운영자가 처리 중입니다.");
            return { result: "NO_CHANGE" as const, report: reportProjection(current, principal.userId), eventId: null };
          }
          let assignedModeratorId: string | null;
          if (current.status === "OPEN" && input.status === "REVIEWING") assignedModeratorId = principal.userId;
          else if (current.status === "REVIEWING") {
            if (current.assignedModeratorId !== principal.userId) throw new ApiFault(403, "REPORT_ASSIGNED_TO_OTHER", "다른 운영자가 처리 중입니다.");
            if (input.status === "OPEN") assignedModeratorId = null;
            else if (input.status === "DISMISSED" || input.status === "ACTIONED") assignedModeratorId = principal.userId;
            else throw new ApiFault(409, "REPORT_TRANSITION_INVALID", "허용되지 않는 상태 변경입니다.");
          } else throw new ApiFault(409, "REPORT_TRANSITION_INVALID", "허용되지 않는 상태 변경입니다.");

          if (input.status === "ACTIONED") {
            if (!linkedAuditId) throw new ApiFault(422, "VALIDATION_FAILED", "연결된 조치 기록을 확인해 주세요.");
            const audit = await store.findAudit(linkedAuditId);
            if (!audit || audit.action !== "CONTENT_TAKEN_DOWN" || audit.target.type !== current.target.type || audit.target.id !== current.target.id || audit.target.postId !== current.target.postId) {
              throw new ApiFault(409, "REPORT_TRANSITION_INVALID", "연결된 조치 기록을 확인해 주세요.");
            }
          } else if (linkedAuditId !== null) throw new ApiFault(422, "VALIDATION_FAILED", "연결된 조치 기록을 확인해 주세요.");
          if (input.status !== "DISMISSED" && resolutionNote !== null) throw new ApiFault(422, "VALIDATION_FAILED", "처리 메모를 확인해 주세요.");

          const updated = await store.updateReport({ reportId: current.id, status: input.status, assignedModeratorId, linkedTakedownAuditId: linkedAuditId, requestId: input.requestId, resolutionNote });
          await store.insertAudit({
            action: "REPORT_STATUS_CHANGED", actorType: "MODERATOR", actorId: principal.userId, target: current.target,
            reasonCode: null, reasonNote: null, requestId: input.requestId, idempotencyRecordId: null,
            policyVersion: 1, retentionPolicyVersion: null, metadata: { reportId: current.id, fromStatus: current.status, toStatus: input.status },
          });
          return { result: "UPDATED" as const, report: reportProjection(updated.report, principal.userId), eventId: updated.eventId };
        });
        return { result, resultStatus: 200, resultCode: result.result, resourceId: input.reportId, eventId: result.eventId };
      },
    });
    return { replay: outcome.replay, value: outcome.record.result };
  }
}
