import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import type { IdempotencyRecord } from "./idempotency.js";
import type {
  AuditEvent, ContentPointer, ContentTarget, ReportRecord, ReportStatus, SafetyCommandStore, SafetyTransactionRunner, TakedownFact, WithdrawalFact,
} from "./store.js";

type Row = Record<string, unknown>;
const TARGET_COLUMNS = Object.freeze({ POST: "target_post_id", COMMENT: "target_comment_id", PROPOSAL: "target_proposal_id" } as const);
const millis = (value: unknown): number => new Date(String(value)).getTime();

function pointerFromRow(row: Row): ContentPointer {
  if (row.target_post_id) return { type: "POST", id: String(row.target_post_id), postId: String(row.target_post_id) };
  if (row.target_comment_id) return { type: "COMMENT", id: String(row.target_comment_id), postId: String(row.post_id) };
  return { type: "PROPOSAL", id: String(row.target_proposal_id), postId: String(row.post_id) };
}

function reportFromRow(row: Row): ReportRecord {
  return {
    id: String(row.id), reporterUserId: row.reporter_user_id === null ? null : String(row.reporter_user_id),
    anonymousScopeId: row.anonymous_scope_id === null ? null : String(row.anonymous_scope_id), target: pointerFromRow(row),
    reasonCode: String(row.reason_code), details: row.details === null ? null : String(row.details), status: row.status as ReportStatus,
    revision: Number(row.revision), assignedModeratorId: row.assigned_moderator_id === null ? null : String(row.assigned_moderator_id),
    statusChangedAtMs: millis(row.status_changed_at), linkedTakedownAuditId: row.linked_takedown_audit_id === null ? null : String(row.linked_takedown_audit_id),
    createdAtMs: millis(row.created_at), retentionPolicyVersion: null,
  };
}

function targetValues(target: ContentPointer): readonly [string | null, string | null, string | null] {
  return [target.type === "POST" ? target.id : null, target.type === "COMMENT" ? target.id : null, target.type === "PROPOSAL" ? target.id : null];
}

export class PostgresSafetyTransactionRunner implements SafetyTransactionRunner {
  readonly #context = new AsyncLocalStorage<PostgresSafetyStore>();
  constructor(private readonly pool: Pool) {}

  async transaction<Result>(command: (store: SafetyCommandStore) => Promise<Result>): Promise<Result> {
    const active = this.#context.getStore();
    if (active) return command(active);
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE furniture_app");
      const store = new PostgresSafetyStore(client);
      const result = await this.#context.run(store, () => command(store));
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}

export class PostgresSafetyStore implements SafetyCommandStore {
  #actorId: string | null = null;
  constructor(private readonly client: PoolClient) {}

  async loadIdempotency<Result>(scopeId: string, operation: string, key: string): Promise<IdempotencyRecord<Result> | null> {
    // Serialize identical keys before any domain read. This turns a unique-key
    // race into an exact replay without holding an external Redis call open.
    await this.client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [`${scopeId}\u0000${operation}\u0000${key}`]);
    this.#actorId = scopeId.startsWith("user:") ? scopeId.slice(5) : null;
    const result = await this.client.query<Row>(
      `SELECT scope_id,operation,key,request_hash,result_status,result_code,resource_id,event_id,created_at,expires_at
         FROM idempotency_records WHERE scope_id=$1 AND operation=$2 AND key=$3`, [scopeId, operation, key],
    );
    const row = result.rows[0];
    if (!row) return null;
    const replay = await this.#rehydrate(operation, scopeId, row);
    return {
      scopeId: String(row.scope_id), operation: String(row.operation), key: String(row.key), requestHash: String(row.request_hash), result: replay as Result,
      resultStatus: Number(row.result_status), resultCode: String(row.result_code), resourceId: row.resource_id === null ? null : String(row.resource_id),
      eventId: row.event_id === null ? null : String(row.event_id), createdAtMs: millis(row.created_at), expiresAtMs: millis(row.expires_at),
    };
  }

  async insertIdempotency<Result>(record: IdempotencyRecord<Result>): Promise<void> {
    await this.client.query(
      `INSERT INTO idempotency_records(id,scope_id,operation,key,request_hash,result_status,result_code,resource_id,event_id,created_at,expires_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,to_timestamp($10/1000.0),to_timestamp($11/1000.0))`,
      [randomUUID(), record.scopeId, record.operation, record.key, record.requestHash, record.resultStatus, record.resultCode, record.resourceId, record.eventId, record.createdAtMs, record.expiresAtMs],
    );
  }

  async loadContent(target: ContentPointer): Promise<ContentTarget | null> {
    let sql: string;
    if (target.type === "POST") {
      sql = `SELECT p.id,p.id AS post_id,p.owner_id AS author_id,TRUE AS parent_public,
        NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_post_id=p.id)
        AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_post_id=p.id) AS own_public FROM posts p WHERE p.id=$1`;
    } else if (target.type === "COMMENT") {
      sql = `SELECT c.id,f.post_id,f.author_id,
        NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_post_id=f.post_id)
        AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_post_id=f.post_id) AS parent_public,
        NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_comment_id=c.id)
        AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_comment_id=c.id) AS own_public
        FROM comments c JOIN feedback f ON f.id=c.feedback_id WHERE c.id=$1`;
    } else {
      sql = `SELECT p.id,p.post_id,f.author_id,
        NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_post_id=p.post_id)
        AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_post_id=p.post_id) AS parent_public,
        NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_proposal_id=p.id)
        AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_proposal_id=p.id) AS own_public
        FROM proposals p JOIN feedback f ON f.id=p.feedback_id WHERE p.id=$1`;
    }
    const result = await this.client.query<Row>(sql, [target.id]);
    const row = result.rows[0];
    return row ? { type: target.type, id: String(row.id), postId: String(row.post_id), authorId: String(row.author_id), parentPublic: Boolean(row.parent_public), ownPublic: Boolean(row.own_public) } : null;
  }

  async findWithdrawal(target: ContentPointer): Promise<WithdrawalFact | null> {
    const column = TARGET_COLUMNS[target.type];
    const result = await this.client.query<Row>(`SELECT id,actor_id,reason_code,request_id,occurred_at FROM author_withdrawals WHERE ${column}=$1`, [target.id]);
    const row = result.rows[0];
    return row ? { id: String(row.id), target, actorId: String(row.actor_id), reasonCode: String(row.reason_code), reasonNote: null, requestId: String(row.request_id), occurredAtMs: millis(row.occurred_at) } : null;
  }

  async insertWithdrawal(input: Omit<WithdrawalFact, "id" | "occurredAtMs">): Promise<WithdrawalFact> {
    const id = randomUUID(); const [post, comment, proposal] = targetValues(input.target);
    const result = await this.client.query<Row>(
      `INSERT INTO author_withdrawals(id,actor_id,target_post_id,target_comment_id,target_proposal_id,reason_code,reason_note,request_id)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING occurred_at`, [id, input.actorId, post, comment, proposal, input.reasonCode, input.reasonNote, input.requestId],
    );
    return { ...input, id, occurredAtMs: millis(result.rows[0]?.occurred_at) };
  }

  async findTakedown(target: ContentPointer): Promise<TakedownFact | null> {
    const column = TARGET_COLUMNS[target.type];
    const result = await this.client.query<Row>(`SELECT id,actor_id,reason_code,note,audit_event_id,request_id,occurred_at FROM moderation_takedowns WHERE ${column}=$1`, [target.id]);
    const row = result.rows[0];
    return row ? { id: String(row.id), target, actorId: String(row.actor_id), reasonCode: String(row.reason_code), note: row.note === null ? null : String(row.note), auditEventId: String(row.audit_event_id), requestId: String(row.request_id), occurredAtMs: millis(row.occurred_at) } : null;
  }

  async insertTakedown(input: Omit<TakedownFact, "id" | "occurredAtMs">): Promise<TakedownFact> {
    const id = randomUUID(); const [post, comment, proposal] = targetValues(input.target);
    const result = await this.client.query<Row>(
      `INSERT INTO moderation_takedowns(id,actor_id,target_post_id,target_comment_id,target_proposal_id,reason_code,note,audit_event_id,request_id)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING occurred_at`, [id, input.actorId, post, comment, proposal, input.reasonCode, input.note, input.auditEventId, input.requestId],
    );
    return { ...input, id, occurredAtMs: millis(result.rows[0]?.occurred_at) };
  }

  async insertAudit(input: Omit<AuditEvent, "id" | "occurredAtMs">): Promise<AuditEvent> {
    const id = randomUUID(); const [post, comment, proposal] = targetValues(input.target);
    const result = await this.client.query<Row>(
      `INSERT INTO audit_events(id,action,actor_type,actor_id,target_post_id,target_comment_id,target_proposal_id,reason_code,reason_note,request_id,idempotency_record_id,metadata,policy_version,retention_policy_version)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14) RETURNING occurred_at`,
      [id, input.action, input.actorType, input.actorId, post, comment, proposal, input.reasonCode, input.reasonNote, input.requestId, input.idempotencyRecordId, JSON.stringify(input.metadata), input.policyVersion, input.retentionPolicyVersion],
    );
    return { ...input, id, occurredAtMs: millis(result.rows[0]?.occurred_at) };
  }

  async hasAnonymousChallengeClaim(issuerHash: string, jtiHash: string): Promise<boolean> {
    const result = await this.client.query("SELECT 1 FROM anonymous_challenge_claims WHERE issuer_hash=$1 AND jti_hash=$2 AND expires_at>now()", [issuerHash, jtiHash]);
    return result.rowCount === 1;
  }

  async claimAnonymousChallenge(issuerHash: string, jtiHash: string, expiresAtMs: number): Promise<boolean> {
    const result = await this.client.query(
      `INSERT INTO anonymous_challenge_claims(issuer_hash,jti_hash,expires_at) VALUES($1,$2,to_timestamp($3/1000.0))
       ON CONFLICT(issuer_hash,jti_hash) DO NOTHING`, [issuerHash, jtiHash, expiresAtMs],
    );
    return result.rowCount === 1;
  }

  async insertReport(input: Omit<ReportRecord, "id" | "status" | "revision" | "assignedModeratorId" | "statusChangedAtMs" | "linkedTakedownAuditId" | "createdAtMs" | "retentionPolicyVersion">): Promise<ReportRecord> {
    const id = randomUUID(); const [post, comment, proposal] = targetValues(input.target);
    const result = await this.client.query<Row>(
      `INSERT INTO reports(id,reporter_user_id,anonymous_scope_id,target_post_id,target_comment_id,target_proposal_id,reason_code,details)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *,COALESCE(target_post_id,(SELECT f.post_id FROM comments c JOIN feedback f ON f.id=c.feedback_id WHERE c.id=target_comment_id),(SELECT p.post_id FROM proposals p WHERE p.id=target_proposal_id)) AS post_id`,
      [id, input.reporterUserId, input.anonymousScopeId, post, comment, proposal, input.reasonCode, input.details],
    );
    return reportFromRow(result.rows[0]!);
  }

  async loadReportForUpdate(reportId: string): Promise<ReportRecord | null> {
    const result = await this.client.query<Row>(`${this.#reportSelect()} WHERE r.id=$1 FOR UPDATE OF r`, [reportId]);
    return result.rows[0] ? reportFromRow(result.rows[0]) : null;
  }

  async updateReport(input: { readonly reportId: string; readonly status: ReportStatus; readonly assignedModeratorId: string | null; readonly linkedTakedownAuditId: string | null; readonly requestId: string; readonly resolutionNote: string | null }): Promise<{ readonly report: ReportRecord; readonly eventId: string }> {
    const before = await this.loadReportForUpdate(input.reportId);
    if (!before) throw new Error("report missing under lock");
    const updated = await this.client.query<Row>(
      `UPDATE reports SET status=$2,revision=revision+1,assigned_moderator_id=$3,status_changed_at=now(),linked_takedown_audit_id=$4
        WHERE id=$1 RETURNING *`, [input.reportId, input.status, input.assignedModeratorId, input.linkedTakedownAuditId],
    );
    const eventId = randomUUID();
    await this.client.query(
      `INSERT INTO report_status_events(id,report_id,from_status,to_status,actor_id,revision,linked_takedown_audit_id,request_id)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, [eventId, input.reportId, before.status, input.status, this.#actorId, before.revision + 1, input.linkedTakedownAuditId, input.requestId],
    );
    const row = updated.rows[0]!;
    row.post_id = before.target.postId;
    return { report: reportFromRow(row), eventId };
  }

  async findAudit(auditId: string): Promise<AuditEvent | null> {
    const result = await this.client.query<Row>(
      `SELECT a.id,a.action,a.actor_type,a.actor_id,a.target_post_id,a.target_comment_id,a.target_proposal_id,a.reason_code,a.request_id,a.idempotency_record_id,a.metadata,a.occurred_at,a.policy_version,a.retention_policy_version,
       COALESCE(a.target_post_id,(SELECT f.post_id FROM comments c JOIN feedback f ON f.id=c.feedback_id WHERE c.id=a.target_comment_id),(SELECT p.post_id FROM proposals p WHERE p.id=a.target_proposal_id)) AS post_id
       FROM audit_events a WHERE a.id=$1`, [auditId],
    );
    const row = result.rows[0];
    return row ? { id: String(row.id), action: row.action as AuditEvent["action"], actorType: row.actor_type as AuditEvent["actorType"], actorId: row.actor_id === null ? null : String(row.actor_id), target: pointerFromRow(row), reasonCode: row.reason_code === null ? null : String(row.reason_code), reasonNote: null, requestId: String(row.request_id), idempotencyRecordId: row.idempotency_record_id === null ? null : String(row.idempotency_record_id), occurredAtMs: millis(row.occurred_at), policyVersion: 1, retentionPolicyVersion: null, metadata: row.metadata as Record<string, string | number | boolean | null> } : null;
  }

  #reportSelect(): string {
    return `SELECT r.*,COALESCE(r.target_post_id,(SELECT f.post_id FROM comments c JOIN feedback f ON f.id=c.feedback_id WHERE c.id=r.target_comment_id),(SELECT p.post_id FROM proposals p WHERE p.id=r.target_proposal_id)) AS post_id FROM reports r`;
  }

  async #rehydrate(operation: string, scopeId: string, row: Row): Promise<unknown> {
    const resourceId = row.resource_id === null ? null : String(row.resource_id);
    if (operation.startsWith("WITHDRAW_") && resourceId) {
      const result = await this.client.query<Row>("SELECT target_post_id,target_comment_id,target_proposal_id,COALESCE(target_post_id,(SELECT f.post_id FROM comments c JOIN feedback f ON f.id=c.feedback_id WHERE c.id=target_comment_id),(SELECT p.post_id FROM proposals p WHERE p.id=target_proposal_id)) AS post_id FROM author_withdrawals WHERE id=$1", [resourceId]);
      return { result: row.result_code, target: pointerFromRow(result.rows[0]!) };
    }
    if (operation === "TAKEDOWN_CONTENT") return { result: row.result_code, auditEventId: row.event_id };
    if (operation === "CREATE_REPORT" && resourceId) return { reportId: resourceId, status: "OPEN", revision: 0 };
    if (operation === "UPDATE_REPORT_STATUS" && resourceId) {
      const report = await this.loadReportForUpdate(resourceId);
      const callerId = scopeId.startsWith("user:") ? scopeId.slice(5) : "";
      return { result: row.result_code, report: report && { id: report.id, status: report.status, revision: report.revision, assignedToCaller: report.assignedModeratorId === callerId }, eventId: row.event_id };
    }
    throw new Error(`unsupported idempotency replay operation: ${operation}`);
  }
}
