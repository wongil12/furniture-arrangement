import type { Principal } from "../ops/index.js";
import type { AtomicIdempotencyPersistence } from "./idempotency.js";

export type ContentType = "POST" | "COMMENT" | "PROPOSAL";
export interface ContentTarget {
  readonly type: ContentType;
  readonly id: string;
  readonly postId: string;
  readonly authorId: string;
  readonly parentPublic: boolean;
  readonly ownPublic: boolean;
}

export interface ContentPointer { readonly type: ContentType; readonly id: string; readonly postId: string }

export interface WithdrawalFact {
  readonly id: string;
  readonly target: ContentPointer;
  readonly actorId: string;
  readonly reasonCode: string;
  readonly reasonNote: string | null;
  readonly requestId: string;
  readonly occurredAtMs: number;
}

export interface TakedownFact {
  readonly id: string;
  readonly target: ContentPointer;
  readonly actorId: string;
  readonly reasonCode: string;
  readonly note: string | null;
  readonly auditEventId: string;
  readonly requestId: string;
  readonly occurredAtMs: number;
}

export type ReportStatus = "OPEN" | "REVIEWING" | "ACTIONED" | "DISMISSED";
export interface ReportRecord {
  readonly id: string;
  readonly reporterUserId: string | null;
  readonly anonymousScopeId: string | null;
  readonly target: ContentPointer;
  readonly reasonCode: string;
  readonly details: string | null;
  readonly status: ReportStatus;
  readonly revision: number;
  readonly assignedModeratorId: string | null;
  readonly statusChangedAtMs: number;
  readonly linkedTakedownAuditId: string | null;
  readonly createdAtMs: number;
  readonly retentionPolicyVersion: null;
}

export interface AuditEvent {
  readonly id: string;
  readonly action: "CONTENT_WITHDRAWN_BY_AUTHOR" | "CONTENT_TAKEN_DOWN" | "REPORT_CREATED" | "REPORT_STATUS_CHANGED" | "FEEDBACK_STATUS_CHANGED" | "PUBLIC_CACHE_PURGE_FAILED";
  readonly actorType: "USER" | "MODERATOR" | "ANONYMOUS" | "SYSTEM";
  readonly actorId: string | null;
  readonly target: ContentPointer;
  readonly reasonCode: string | null;
  readonly reasonNote: string | null;
  readonly requestId: string;
  readonly idempotencyRecordId: string | null;
  readonly occurredAtMs: number;
  readonly policyVersion: 1;
  readonly retentionPolicyVersion: null;
  readonly metadata: Readonly<Record<string, string | number | boolean | null>>;
}

export interface SafetyCommandStore extends AtomicIdempotencyPersistence {
  loadContent(target: ContentPointer): Promise<ContentTarget | null>;
  findWithdrawal(target: ContentPointer): Promise<WithdrawalFact | null>;
  insertWithdrawal(input: Omit<WithdrawalFact, "id" | "occurredAtMs">): Promise<WithdrawalFact>;
  findTakedown(target: ContentPointer): Promise<TakedownFact | null>;
  insertTakedown(input: Omit<TakedownFact, "id" | "occurredAtMs">): Promise<TakedownFact>;
  insertAudit(input: Omit<AuditEvent, "id" | "occurredAtMs">): Promise<AuditEvent>;
  hasAnonymousChallengeClaim(issuerHash: string, jtiHash: string): Promise<boolean>;
  claimAnonymousChallenge(issuerHash: string, jtiHash: string, expiresAtMs: number): Promise<boolean>;
  insertReport(input: Omit<ReportRecord, "id" | "status" | "revision" | "assignedModeratorId" | "statusChangedAtMs" | "linkedTakedownAuditId" | "createdAtMs" | "retentionPolicyVersion">): Promise<ReportRecord>;
  loadReportForUpdate(reportId: string): Promise<ReportRecord | null>;
  updateReport(input: { readonly reportId: string; readonly status: ReportStatus; readonly assignedModeratorId: string | null; readonly linkedTakedownAuditId: string | null; readonly requestId: string; readonly resolutionNote: string | null }): Promise<{ readonly report: ReportRecord; readonly eventId: string }>;
  findAudit(auditId: string): Promise<AuditEvent | null>;
}

export interface SafetyTransactionRunner {
  transaction<Result>(command: (store: SafetyCommandStore) => Promise<Result>): Promise<Result>;
}

export interface CachePurger {
  purge(target: ContentPointer): Promise<void>;
}

export interface ActorContext { readonly principal: Principal; readonly requestId: string; readonly idempotencyKey: string }
