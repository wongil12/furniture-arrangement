import { describe, expect, it } from "vitest";
import type { Pool, PoolClient, QueryResult } from "pg";
import { verifyTf04PostgresConsumer } from "../ops/composition.js";
import { PostgresSafetyTransactionRunner } from "./postgres.js";

type Row = Record<string, unknown>;

class FakeClient {
  readonly statements: string[] = [];
  failIdempotency = false;
  released = false;
  async query<RowType extends Row = Row>(text: string, values?: readonly unknown[]): Promise<QueryResult<RowType>> {
    this.statements.push(text);
    if (this.failIdempotency && text.includes("INSERT INTO idempotency_records")) throw new Error("idempotency insert failed");
    let rows: Row[] = [];
    if (text.includes("RETURNING occurred_at")) rows = [{ occurred_at: "2026-08-10T00:00:00.000Z" }];
    if (text.includes("server_version_num")) rows = [{ server_version_num: "180004", role: "furniture_app" }];
    if (text.includes("to_regclass")) rows = ((values?.[0] as readonly string[] | undefined) ?? []).map((name) => ({ name, relation: name }));
    if (text.includes("has_column_privilege")) rows = [{ feedback_update: true, report_update: true }];
    return { rows: rows as RowType[], rowCount: rows.length, command: "", oid: 0, fields: [] };
  }
  release(): void { this.released = true; }
}

const pool = (client: FakeClient): Pool => ({ async connect() { return client as unknown as PoolClient; } }) as unknown as Pool;

describe("TF-04 PostgreSQL production composition", () => {
  it("MAJ-01 orders fact/audit/idempotency on one furniture_app transaction", async () => {
    const client = new FakeClient();
    const runner = new PostgresSafetyTransactionRunner(pool(client));
    await runner.transaction(async (store) => {
      await store.insertWithdrawal({ target: { type: "POST", id: "00000000-0000-0000-0000-000000000001", postId: "00000000-0000-0000-0000-000000000001" }, actorId: "00000000-0000-0000-0000-000000000002", reasonCode: "PRIVACY", reasonNote: null, requestId: "req" });
      await store.insertAudit({ action: "CONTENT_WITHDRAWN_BY_AUTHOR", actorType: "USER", actorId: "00000000-0000-0000-0000-000000000002", target: { type: "POST", id: "00000000-0000-0000-0000-000000000001", postId: "00000000-0000-0000-0000-000000000001" }, reasonCode: "PRIVACY", reasonNote: null, requestId: "req", idempotencyRecordId: null, policyVersion: 1, retentionPolicyVersion: null, metadata: {} });
      await store.insertIdempotency({ scopeId: "user:u", operation: "WITHDRAW_POST", key: "postgres-key", requestHash: "a".repeat(64), result: {}, resultStatus: 200, resultCode: "WITHDRAWN", resourceId: null, eventId: null, createdAtMs: 1_000, expiresAtMs: 86_401_000 });
    });
    expect(client.statements[0]).toBe("BEGIN");
    expect(client.statements[1]).toBe("SET LOCAL ROLE furniture_app");
    expect(client.statements.at(-1)).toBe("COMMIT");
    expect(client.statements.findIndex((sql) => sql.includes("author_withdrawals"))).toBeLessThan(client.statements.findIndex((sql) => sql.includes("audit_events")));
    expect(client.statements.findIndex((sql) => sql.includes("audit_events"))).toBeLessThan(client.statements.findIndex((sql) => sql.includes("idempotency_records")));
  });

  it("MAJ-01 rolls the transaction back when the final idempotency insert faults", async () => {
    const client = new FakeClient(); client.failIdempotency = true;
    const runner = new PostgresSafetyTransactionRunner(pool(client));
    await expect(runner.transaction((store) => store.insertIdempotency({ scopeId: "user:u", operation: "X", key: "postgres-key", requestHash: "a".repeat(64), result: {}, resultStatus: 200, resultCode: "OK", resourceId: null, eventId: null, createdAtMs: 1_000, expiresAtMs: 86_401_000 }))).rejects.toThrow("idempotency insert failed");
    expect(client.statements).toContain("ROLLBACK");
    expect(client.statements).not.toContain("COMMIT");
  });

  it("exact PG18.4 consumer entrypoint passes only the exact version, role, schema, and ACL", async () => {
    const client = new FakeClient();
    await expect(verifyTf04PostgresConsumer(pool(client))).resolves.toMatchObject({ serverVersionNum: "180004", role: "furniture_app" });
    const wrong = new FakeClient();
    wrong.query = async function<RowType extends Row = Row>(text: string): Promise<QueryResult<RowType>> {
      this.statements.push(text);
      const rows = text.includes("server_version_num") ? [{ server_version_num: "180003", role: "furniture_app" }] : [];
      return { rows: rows as unknown as RowType[], rowCount: rows.length, command: "", oid: 0, fields: [] };
    };
    await expect(verifyTf04PostgresConsumer(pool(wrong))).rejects.toThrow("TF04_POSTGRES_EXACT_RUNTIME_REQUIRED");
  });
});
