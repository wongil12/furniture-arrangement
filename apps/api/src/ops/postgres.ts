import type { Pool, PoolClient } from "pg";
import type { AuditEvent, ContentPointer, ReportRecord, ReportStatus } from "../safety/store.js";
import type { OperationsReadStore, ReportHistoryView } from "./queries.js";

type Row = Record<string, unknown>;
const millis = (value: unknown): number => new Date(String(value)).getTime();

function target(row: Row): ContentPointer {
  if (row.target_post_id) return { type: "POST", id: String(row.target_post_id), postId: String(row.target_post_id) };
  if (row.target_comment_id) return { type: "COMMENT", id: String(row.target_comment_id), postId: String(row.post_id) };
  return { type: "PROPOSAL", id: String(row.target_proposal_id), postId: String(row.post_id) };
}

function report(row: Row): ReportRecord {
  return {
    id: String(row.id), reporterUserId: row.reporter_user_id === null ? null : String(row.reporter_user_id), anonymousScopeId: row.anonymous_scope_id === null ? null : String(row.anonymous_scope_id),
    target: target(row), reasonCode: String(row.reason_code), details: row.details === null ? null : String(row.details), status: row.status as ReportStatus,
    revision: Number(row.revision), assignedModeratorId: row.assigned_moderator_id === null ? null : String(row.assigned_moderator_id), statusChangedAtMs: millis(row.status_changed_at),
    linkedTakedownAuditId: row.linked_takedown_audit_id === null ? null : String(row.linked_takedown_audit_id), createdAtMs: millis(row.created_at), retentionPolicyVersion: null,
  };
}

const REPORT_SELECT = `SELECT r.*,COALESCE(r.target_post_id,
  (SELECT f.post_id FROM comments c JOIN feedback f ON f.id=c.feedback_id WHERE c.id=r.target_comment_id),
  (SELECT p.post_id FROM proposals p WHERE p.id=r.target_proposal_id)) AS post_id FROM reports r`;

export class PostgresOperationsReadStore implements OperationsReadStore {
  constructor(private readonly pool: Pool) {}

  async listReports(input: { readonly status?: string; readonly assignedModeratorId?: string; readonly cursor?: string; readonly limit: number }): Promise<{ readonly reports: readonly ReportRecord[]; readonly nextCursor: string | null }> {
    return this.#read("furniture_app", async (client) => {
      const values: unknown[] = [];
      const predicates: string[] = [];
      if (input.status !== undefined) { values.push(input.status); predicates.push(`r.status=$${values.length}`); }
      if (input.assignedModeratorId !== undefined) { values.push(input.assignedModeratorId); predicates.push(`r.assigned_moderator_id=$${values.length}`); }
      if (input.cursor !== undefined) { values.push(input.cursor); predicates.push(`r.id<$${values.length}`); }
      values.push(input.limit + 1);
      const result = await client.query<Row>(`${REPORT_SELECT} ${predicates.length ? `WHERE ${predicates.join(" AND ")}` : ""} ORDER BY r.created_at DESC,r.id DESC LIMIT $${values.length}`, values);
      const page = result.rows.slice(0, input.limit);
      return { reports: page.map(report), nextCursor: result.rows.length > input.limit ? String(page.at(-1)?.id) : null };
    });
  }

  async loadReport(reportId: string): Promise<{ readonly report: ReportRecord; readonly history: readonly ReportHistoryView[] } | null> {
    return this.#read("furniture_app", async (client) => {
      const found = await client.query<Row>(`${REPORT_SELECT} WHERE r.id=$1`, [reportId]);
      const row = found.rows[0];
      if (!row) return null;
      const events = await client.query<Row>("SELECT id,from_status,to_status,revision,occurred_at FROM report_status_events WHERE report_id=$1 ORDER BY revision,id", [reportId]);
      const history: ReportHistoryView[] = events.rows.map((event) => ({ id: String(event.id), fromStatus: String(event.from_status), toStatus: String(event.to_status), revision: Number(event.revision), occurredAt: new Date(millis(event.occurred_at)).toISOString() }));
      return { report: report(row), history };
    });
  }

  async listAudit(input: { readonly cursor?: string; readonly limit: number }): Promise<{ readonly events: readonly AuditEvent[]; readonly nextCursor: string | null }> {
    return this.#read("furniture_app", async (client) => {
      const values: unknown[] = [];
      const predicate = input.cursor === undefined ? "" : (values.push(input.cursor), `WHERE a.id<$${values.length}`);
      values.push(input.limit + 1);
      const result = await client.query<Row>(
        `SELECT a.id,a.action,a.actor_type,a.actor_id,a.target_post_id,a.target_comment_id,a.target_proposal_id,a.reason_code,a.request_id,a.idempotency_record_id,a.metadata,a.occurred_at,a.policy_version,a.retention_policy_version,COALESCE(a.target_post_id,
          (SELECT f.post_id FROM comments c JOIN feedback f ON f.id=c.feedback_id WHERE c.id=a.target_comment_id),
          (SELECT p.post_id FROM proposals p WHERE p.id=a.target_proposal_id)) AS post_id
           FROM audit_events a ${predicate} ORDER BY a.occurred_at DESC,a.id DESC LIMIT $${values.length}`, values,
      );
      const page = result.rows.slice(0, input.limit);
      await client.query("SET LOCAL ROLE furniture_auditor");
      const notes = page.length === 0 ? { rows: [] as { id: string; reason_note: string | null }[] } : await client.query<{ id: string; reason_note: string | null }>("SELECT id,reason_note FROM audit_events WHERE id=ANY($1::uuid[])", [page.map((row) => row.id)]);
      const noteById = new Map(notes.rows.map((row) => [row.id, row.reason_note]));
      const events: AuditEvent[] = page.map((row) => ({
        id: String(row.id), action: row.action as AuditEvent["action"], actorType: row.actor_type as AuditEvent["actorType"], actorId: row.actor_id === null ? null : String(row.actor_id),
        target: target(row), reasonCode: row.reason_code === null ? null : String(row.reason_code), reasonNote: noteById.get(String(row.id)) ?? null, requestId: String(row.request_id),
        idempotencyRecordId: row.idempotency_record_id === null ? null : String(row.idempotency_record_id), occurredAtMs: millis(row.occurred_at), policyVersion: Number(row.policy_version) as 1, retentionPolicyVersion: null, metadata: row.metadata as Record<string, string | number | boolean | null>,
      }));
      return { events, nextCursor: result.rows.length > input.limit ? String(page.at(-1)?.id) : null };
    });
  }

  async #read<Result>(role: "furniture_app" | "furniture_auditor", work: (client: PoolClient) => Promise<Result>): Promise<Result> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN READ ONLY");
      await client.query(`SET LOCAL ROLE ${role}`);
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally { client.release(); }
  }
}
