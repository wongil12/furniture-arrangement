import { randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import type { IdempotencyRecord } from "../safety/idempotency.js";
import type { FeedbackCommandStore, FeedbackCounts, FeedbackState, FeedbackTransactionRunner, ReceptionStatus, UpdateFeedbackResult } from "./service.js";

type Row = Record<string, unknown>;

function millis(value: unknown): number { return new Date(String(value)).getTime(); }

function feedbackState(row: Row): FeedbackState {
  return {
    id: String(row.id), postId: String(row.post_id), postOwnerId: String(row.post_owner_id), authorId: String(row.author_id),
    kind: row.kind as FeedbackState["kind"], receptionStatus: row.reception_status as ReceptionStatus,
    statusRevision: Number(row.status_revision), statusChangedAtMs: millis(row.status_changed_at),
    statusChangedBy: row.status_changed_by === null ? null : String(row.status_changed_by), createdAtMs: millis(row.created_at),
    parentPublic: Boolean(row.parent_public), ownPublic: Boolean(row.own_public),
  };
}

function view(state: FeedbackState): UpdateFeedbackResult["feedback"] {
  return {
    id: state.id, kind: state.kind, receptionStatus: state.receptionStatus, statusRevision: state.statusRevision,
    statusChangedAt: new Date(state.statusChangedAtMs).toISOString(), statusChangedByRole: state.statusChangedBy === null ? null : "POST_AUTHOR",
    createdAt: new Date(state.createdAtMs).toISOString(),
  };
}

export class PostgresFeedbackTransactionRunner implements FeedbackTransactionRunner {
  constructor(private readonly pool: Pool) {}

  async transaction<Result>(command: (store: FeedbackCommandStore) => Promise<Result>): Promise<Result> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE furniture_app");
      const result = await command(new PostgresFeedbackStore(client));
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

export class PostgresFeedbackStore implements FeedbackCommandStore {
  constructor(private readonly client: PoolClient) {}

  async loadIdempotency(scopeId: string, operation: string, key: string): Promise<IdempotencyRecord<UpdateFeedbackResult> | null> {
    await this.client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [`${scopeId}\u0000${operation}\u0000${key}`]);
    const result = await this.client.query<Row>(
      `SELECT scope_id,operation,key,request_hash,result_status,result_code,resource_id,event_id,created_at,expires_at
         FROM idempotency_records WHERE scope_id=$1 AND operation=$2 AND key=$3 FOR UPDATE`, [scopeId, operation, key],
    );
    const row = result.rows[0];
    if (!row || row.resource_id === null) return null;
    const parent = await this.client.query<{ post_id: string }>("SELECT post_id FROM feedback WHERE id=$1", [row.resource_id]);
    const postId = parent.rows[0]?.post_id;
    const state = postId ? await this.loadForUpdate(postId, String(row.resource_id)) : null;
    // The schema intentionally stores no response body. Rehydrate the safe
    // projection from authoritative rows; event identity remains stable.
    if (!state) throw new Error("idempotency result references unavailable feedback");
    const value: UpdateFeedbackResult = {
      result: row.result_code as UpdateFeedbackResult["result"], feedback: view(state),
      eventId: row.event_id === null ? null : String(row.event_id), postFeedbackCounts: await this.publicCounts(state.postId),
    };
    return {
      scopeId: String(row.scope_id), operation: String(row.operation), key: String(row.key), requestHash: String(row.request_hash), result: value,
      resultStatus: Number(row.result_status), resultCode: String(row.result_code), resourceId: String(row.resource_id),
      eventId: row.event_id === null ? null : String(row.event_id), createdAtMs: millis(row.created_at), expiresAtMs: millis(row.expires_at),
    };
  }

  async insertIdempotency(record: IdempotencyRecord<UpdateFeedbackResult>): Promise<void> {
    await this.client.query(
      `INSERT INTO idempotency_records(id,scope_id,operation,key,request_hash,result_status,result_code,resource_id,event_id,created_at,expires_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,to_timestamp($10/1000.0),to_timestamp($11/1000.0))`,
      [randomUUID(), record.scopeId, record.operation, record.key, record.requestHash, record.resultStatus, record.resultCode, record.resourceId, record.eventId, record.createdAtMs, record.expiresAtMs],
    );
  }

  async loadForUpdate(postId: string, feedbackId: string): Promise<FeedbackState | null> {
    const result = await this.client.query<Row>(
      `SELECT f.*,p.owner_id AS post_owner_id,
              NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_post_id=p.id)
                AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_post_id=p.id) AS parent_public,
              NOT EXISTS(SELECT 1 FROM author_withdrawals w
                WHERE w.target_comment_id=(SELECT c.id FROM comments c WHERE c.feedback_id=f.id)
                   OR w.target_proposal_id=(SELECT pr.id FROM proposals pr WHERE pr.feedback_id=f.id))
                AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t
                WHERE t.target_comment_id=(SELECT c.id FROM comments c WHERE c.feedback_id=f.id)
                   OR t.target_proposal_id=(SELECT pr.id FROM proposals pr WHERE pr.feedback_id=f.id)) AS own_public
         FROM feedback f JOIN posts p ON p.id=f.post_id
        WHERE f.id=$1 AND f.post_id=$2 FOR UPDATE OF f`, [feedbackId, postId],
    );
    return result.rows[0] ? feedbackState(result.rows[0]) : null;
  }

  async updateStatus(feedbackId: string, status: ReceptionStatus, actorId: string, requestId: string): Promise<{ readonly state: FeedbackState; readonly eventId: string }> {
    const before = await this.client.query<Row>("SELECT reception_status,status_revision,post_id FROM feedback WHERE id=$1 FOR UPDATE", [feedbackId]);
    const current = before.rows[0];
    if (!current) throw new Error("feedback missing under lock");
    const updated = await this.client.query<Row>(
      `UPDATE feedback SET reception_status=$2,status_revision=status_revision+1,status_changed_at=now(),status_changed_by=$3
        WHERE id=$1 RETURNING *`, [feedbackId, status, actorId],
    );
    const eventId = randomUUID();
    await this.client.query(
      `INSERT INTO feedback_status_events(id,feedback_id,from_status,to_status,actor_id,revision,request_id)
       VALUES($1,$2,$3,$4,$5,$6,$7)`, [eventId, feedbackId, current.reception_status, status, actorId, Number(current.status_revision) + 1, requestId],
    );
    const state = await this.loadForUpdate(String(current.post_id), feedbackId);
    if (!state || !updated.rows[0]) throw new Error("feedback disappeared after update");
    return { state, eventId };
  }

  async publicCounts(postId: string): Promise<FeedbackCounts> {
    const result = await this.client.query<{ reception_status: ReceptionStatus; count: string }>(
      `SELECT f.reception_status,count(*)::text AS count FROM feedback f
         WHERE f.post_id=$1
           AND NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_post_id=f.post_id)
           AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_post_id=f.post_id)
           AND NOT EXISTS(SELECT 1 FROM author_withdrawals w
             WHERE w.target_comment_id=(SELECT c.id FROM comments c WHERE c.feedback_id=f.id)
                OR w.target_proposal_id=(SELECT p.id FROM proposals p WHERE p.feedback_id=f.id))
           AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t
             WHERE t.target_comment_id=(SELECT c.id FROM comments c WHERE c.feedback_id=f.id)
                OR t.target_proposal_id=(SELECT p.id FROM proposals p WHERE p.feedback_id=f.id))
       GROUP BY f.reception_status`, [postId],
    );
    const counts: Record<ReceptionStatus, number> = { OPEN: 0, ACKNOWLEDGED: 0, PLANNED: 0, DECLINED: 0 };
    for (const row of result.rows) counts[row.reception_status] = Number(row.count);
    return Object.freeze(counts);
  }
}
