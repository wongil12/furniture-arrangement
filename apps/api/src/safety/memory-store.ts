import { randomUUID } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import type { IdempotencyRecord } from "./idempotency.js";
import type {
  AuditEvent,
  ContentPointer,
  ContentTarget,
  ReportRecord,
  SafetyCommandStore,
  SafetyTransactionRunner,
  TakedownFact,
  WithdrawalFact,
} from "./store.js";

interface MemorySnapshot {
  readonly contents: Map<string, ContentTarget>;
  readonly withdrawals: Map<string, WithdrawalFact>;
  readonly takedowns: Map<string, TakedownFact>;
  readonly reports: Map<string, ReportRecord>;
  readonly audits: Map<string, AuditEvent>;
  readonly claims: Map<string, number>;
  readonly reportEventCount: number;
  readonly idempotency: Map<string, IdempotencyRecord<unknown>>;
}

function pointerKey(target: ContentPointer): string {
  return `${target.type}:${target.postId}:${target.id}`;
}

/** Deterministic transaction/fault adapter. Production persistence is PostgreSQL. */
export class MemorySafetyStore implements SafetyCommandStore, SafetyTransactionRunner {
  readonly contents = new Map<string, ContentTarget>();
  readonly withdrawals = new Map<string, WithdrawalFact>();
  readonly takedowns = new Map<string, TakedownFact>();
  readonly reports = new Map<string, ReportRecord>();
  readonly audits = new Map<string, AuditEvent>();
  readonly challengeClaims = new Map<string, number>();
  readonly reportEvents: { readonly id: string; readonly reportId: string; readonly fromStatus: string; readonly toStatus: string; readonly revision: number; readonly resolutionNote: string | null; readonly requestId: string }[] = [];
  readonly idempotency = new Map<string, IdempotencyRecord<unknown>>();
  failAuditInsert = false;
  failReportEventInsert = false;
  failIdempotencyInsert = false;
  readonly #clock: () => number;
  readonly #id: () => string;
  #lock: Promise<void> = Promise.resolve();
  readonly #transactionContext = new AsyncLocalStorage<boolean>();

  constructor(initial: readonly ContentTarget[] = [], clock: () => number = Date.now, id: () => string = randomUUID) {
    for (const target of initial) this.contents.set(pointerKey(target), target);
    this.#clock = clock;
    this.#id = id;
  }

  async transaction<Result>(command: (store: SafetyCommandStore) => Promise<Result>): Promise<Result> {
    if (this.#transactionContext.getStore() === true) return command(this);
    const previous = this.#lock;
    let unlock!: () => void;
    this.#lock = new Promise<void>((resolve) => { unlock = resolve; });
    await previous;
    const snapshot = this.#snapshot();
    try {
      return await this.#transactionContext.run(true, () => command(this));
    } catch (error) {
      this.#restore(snapshot);
      throw error;
    } finally {
      unlock();
    }
  }

  async loadIdempotency<Result>(scopeId: string, operation: string, key: string): Promise<IdempotencyRecord<Result> | null> {
    return (this.idempotency.get(`${scopeId}\u0000${operation}\u0000${key}`) as IdempotencyRecord<Result> | undefined) ?? null;
  }

  async insertIdempotency<Result>(record: IdempotencyRecord<Result>): Promise<void> {
    if (this.failIdempotencyInsert) throw new Error("idempotency insert failed");
    const key = `${record.scopeId}\u0000${record.operation}\u0000${record.key}`;
    if (this.idempotency.has(key)) throw new Error("idempotency uniqueness race");
    this.idempotency.set(key, record as IdempotencyRecord<unknown>);
  }

  async loadContent(pointer: ContentPointer): Promise<ContentTarget | null> {
    const target = this.contents.get(pointerKey(pointer));
    if (!target) return null;
    const ownHidden = this.withdrawals.has(pointerKey(pointer)) || this.takedowns.has(pointerKey(pointer));
    const postPointer: ContentPointer = { type: "POST", id: pointer.postId, postId: pointer.postId };
    const parentHidden = pointer.type === "POST" ? false : this.withdrawals.has(pointerKey(postPointer)) || this.takedowns.has(pointerKey(postPointer));
    return Object.freeze({ ...target, ownPublic: target.ownPublic && !ownHidden, parentPublic: target.parentPublic && !parentHidden });
  }

  async findWithdrawal(target: ContentPointer): Promise<WithdrawalFact | null> { return this.withdrawals.get(pointerKey(target)) ?? null; }

  async insertWithdrawal(input: Omit<WithdrawalFact, "id" | "occurredAtMs">): Promise<WithdrawalFact> {
    const fact = Object.freeze({ ...input, id: this.#id(), occurredAtMs: this.#clock() });
    this.withdrawals.set(pointerKey(input.target), fact);
    return fact;
  }

  async findTakedown(target: ContentPointer): Promise<TakedownFact | null> { return this.takedowns.get(pointerKey(target)) ?? null; }

  async insertTakedown(input: Omit<TakedownFact, "id" | "occurredAtMs">): Promise<TakedownFact> {
    const fact = Object.freeze({ ...input, id: this.#id(), occurredAtMs: this.#clock() });
    this.takedowns.set(pointerKey(input.target), fact);
    return fact;
  }

  async insertAudit(input: Omit<AuditEvent, "id" | "occurredAtMs">): Promise<AuditEvent> {
    if (this.failAuditInsert) throw new Error("audit insert failed");
    const audit = Object.freeze({ ...input, id: this.#id(), occurredAtMs: this.#clock() });
    this.audits.set(audit.id, audit);
    return audit;
  }

  async hasAnonymousChallengeClaim(issuerHash: string, jtiHash: string): Promise<boolean> {
    const key = `${issuerHash}:${jtiHash}`;
    const expiresAt = this.challengeClaims.get(key);
    if (expiresAt === undefined) return false;
    if (expiresAt <= this.#clock()) { this.challengeClaims.delete(key); return false; }
    return true;
  }

  async claimAnonymousChallenge(issuerHash: string, jtiHash: string, expiresAtMs: number): Promise<boolean> {
    const key = `${issuerHash}:${jtiHash}`;
    if (await this.hasAnonymousChallengeClaim(issuerHash, jtiHash)) return false;
    this.challengeClaims.set(key, expiresAtMs);
    return true;
  }

  async insertReport(input: Omit<ReportRecord, "id" | "status" | "revision" | "assignedModeratorId" | "statusChangedAtMs" | "linkedTakedownAuditId" | "createdAtMs" | "retentionPolicyVersion">): Promise<ReportRecord> {
    const now = this.#clock();
    const report: ReportRecord = Object.freeze({
      ...input,
      id: this.#id(),
      status: "OPEN",
      revision: 0,
      assignedModeratorId: null,
      statusChangedAtMs: now,
      linkedTakedownAuditId: null,
      createdAtMs: now,
      retentionPolicyVersion: null,
    });
    this.reports.set(report.id, report);
    return report;
  }

  async loadReportForUpdate(reportId: string): Promise<ReportRecord | null> { return this.reports.get(reportId) ?? null; }

  async updateReport(input: { readonly reportId: string; readonly status: ReportRecord["status"]; readonly assignedModeratorId: string | null; readonly linkedTakedownAuditId: string | null; readonly requestId: string; readonly resolutionNote: string | null }): Promise<{ readonly report: ReportRecord; readonly eventId: string }> {
    const current = this.reports.get(input.reportId);
    if (!current) throw new Error("report missing under lock");
    const report = Object.freeze({
      ...current,
      status: input.status,
      revision: current.revision + 1,
      assignedModeratorId: input.assignedModeratorId,
      linkedTakedownAuditId: input.linkedTakedownAuditId,
      statusChangedAtMs: this.#clock(),
    });
    this.reports.set(report.id, report);
    if (this.failReportEventInsert) throw new Error("report event insert failed");
    const eventId = this.#id();
    this.reportEvents.push({ id: eventId, reportId: report.id, fromStatus: current.status, toStatus: report.status, revision: report.revision, resolutionNote: input.resolutionNote, requestId: input.requestId });
    return { report, eventId };
  }

  async findAudit(auditId: string): Promise<AuditEvent | null> { return this.audits.get(auditId) ?? null; }

  #snapshot(): MemorySnapshot {
    return {
      contents: new Map(this.contents), withdrawals: new Map(this.withdrawals), takedowns: new Map(this.takedowns),
      reports: new Map(this.reports), audits: new Map(this.audits), claims: new Map(this.challengeClaims), reportEventCount: this.reportEvents.length,
      idempotency: new Map(this.idempotency),
    };
  }

  #restore(snapshot: MemorySnapshot): void {
    const restoreMap = <Key, Value>(target: Map<Key, Value>, source: Map<Key, Value>): void => { target.clear(); for (const [key, value] of source) target.set(key, value); };
    restoreMap(this.contents, snapshot.contents);
    restoreMap(this.withdrawals, snapshot.withdrawals);
    restoreMap(this.takedowns, snapshot.takedowns);
    restoreMap(this.reports, snapshot.reports);
    restoreMap(this.audits, snapshot.audits);
    restoreMap(this.challengeClaims, snapshot.claims);
    restoreMap(this.idempotency, snapshot.idempotency);
    this.reportEvents.splice(snapshot.reportEventCount);
  }
}
