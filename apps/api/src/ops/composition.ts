import type { Pool } from "pg";
import { PostgresInternalGrantSource, PostgresOidcTransactionStore, PostgresSessionStore } from "../auth/postgres.js";
import { PostgresFeedbackTransactionRunner } from "../feedback/postgres.js";
import { PostgresSafetyTransactionRunner } from "../safety/postgres.js";
import { PostgresOperationsReadStore } from "./postgres.js";

/** Production TF-04 persistence composition; provider clients stay in TF-08. */
export function createTf04PostgresComposition(pool: Pool) {
  return Object.freeze({
    sessions: new PostgresSessionStore(pool),
    oidcTransactions: new PostgresOidcTransactionStore(pool),
    internalGrants: new PostgresInternalGrantSource(pool),
    feedbackTransactions: new PostgresFeedbackTransactionRunner(pool),
    safetyTransactions: new PostgresSafetyTransactionRunner(pool),
    operations: new PostgresOperationsReadStore(pool),
  });
}

export interface Tf04PostgresConsumerEvidence {
  readonly serverVersionNum: "180004";
  readonly role: "furniture_app";
  readonly tables: readonly string[];
}

/** Required-CI entrypoint. Any version/schema/ACL mismatch fails closed. */
export async function verifyTf04PostgresConsumer(pool: Pool): Promise<Tf04PostgresConsumerEvidence> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN READ ONLY");
    await client.query("SET LOCAL ROLE furniture_app");
    const runtime = await client.query<{ server_version_num: string; role: string }>("SELECT current_setting('server_version_num') AS server_version_num,current_user AS role");
    const exact = runtime.rows[0];
    if (exact?.server_version_num !== "180004" || exact.role !== "furniture_app") throw new Error("TF04_POSTGRES_EXACT_RUNTIME_REQUIRED");
    const required = ["auth_sessions", "oidc_login_transactions", "internal_role_grants", "feedback", "feedback_status_events", "author_withdrawals", "moderation_takedowns", "reports", "report_status_events", "audit_events", "anonymous_challenge_claims", "idempotency_records"] as const;
    const tables = await client.query<{ name: string; relation: string | null }>("SELECT name,to_regclass(name) AS relation FROM unnest($1::text[]) AS name", [required]);
    if (tables.rows.length !== required.length || tables.rows.some((row) => row.relation === null || !required.includes(row.name as typeof required[number]))) throw new Error("TF04_POSTGRES_SCHEMA_REQUIRED");
    const acl = await client.query<{ feedback_update: boolean; report_update: boolean }>(
      "SELECT has_column_privilege(current_user,'feedback','reception_status','UPDATE') AS feedback_update,has_column_privilege(current_user,'reports','status','UPDATE') AS report_update",
    );
    if (!acl.rows[0]?.feedback_update || !acl.rows[0]?.report_update) throw new Error("TF04_POSTGRES_ACL_REQUIRED");
    await client.query("ROLLBACK");
    return { serverVersionNum: "180004", role: "furniture_app", tables: Object.freeze([...required]) };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally { client.release(); }
}
