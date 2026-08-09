import { describe, expect, it } from "vitest";
import { COMPARISON_SQL } from "../comparison/postgres.js";
import { PUBLIC_POST_SQL } from "../posts/postgres.js";
import { PROPOSAL_SQL } from "../proposals/postgres.js";
import { Tf03ApiError } from "./model.js";
import { DRAFT_SQL, withPostgresTransactionRetry, type PostgresTransactionProvider, type SqlExecutor } from "./postgres.js";

const executor: SqlExecutor = { query: async () => ({ rows: [], rowCount: 0 }) };

describe("TF-03 PostgreSQL contract", () => {
  it("locks publish, conditionally updates revisions, freezes Draft membership, and keeps aggregate writes transaction-addressable", () => {
    expect(DRAFT_SQL.publishLock).toMatch(/FOR UPDATE/u);
    expect(DRAFT_SQL.replace).toMatch(/state='ACTIVE' AND revision=\$3 RETURNING/u);
    expect(DRAFT_SQL.listSnapshot).toMatch(/draft_list_snapshot_members/u);
    expect(DRAFT_SQL.listPage).toMatch(/l\.owner_id=\$2 AND l\.state_filter=\$3 AND l\.expires_at>clock_timestamp\(\)/u);
    for (const stage of ["insertSnapshot", "insertWall", "insertStructure", "insertFurniture", "insertPlacement", "insertPost", "terminalDraft", "insertIdempotency", "insertPublishAudit"] as const) expect(DRAFT_SQL[stage], stage).toMatch(/INSERT|UPDATE/u);
  });

  it("uses live tuple keysets and effective-public predicates without offset pagination", () => {
    expect(PUBLIC_POST_SQL.commentsLiveKeyset).toMatch(/\(f\.created_at,c\.id\)>\(\$3,\$4::uuid\)/u);
    expect(PUBLIC_POST_SQL.commentsLiveKeyset).toMatch(/ORDER BY f\.created_at ASC,c\.id ASC LIMIT \$5/u);
    expect(PROPOSAL_SQL.listLiveKeyset).toMatch(/\(f\.created_at,p\.id\)>\(\$3,\$4::uuid\)/u);
    expect(PROPOSAL_SQL.listLiveKeyset).toMatch(/ORDER BY f\.created_at ASC,p\.id ASC LIMIT \$5/u);
    for (const query of [PUBLIC_POST_SQL.detail, PUBLIC_POST_SQL.counts, PUBLIC_POST_SQL.commentsLiveKeyset, PROPOSAL_SQL.listLiveKeyset, PROPOSAL_SQL.detail, COMPARISON_SQL.readModel]) {
      expect(query).toMatch(/author_withdrawals/u); expect(query).toMatch(/moderation_takedowns/u); expect(query).not.toMatch(/OFFSET/u);
    }
    expect(COMPARISON_SQL.readModel).toMatch(/snapshot_furniture_id/u); expect(COMPARISON_SQL.readModel).toMatch(/^SELECT/u); expect(COMPARISON_SQL.readModel).not.toMatch(/INSERT|UPDATE|DELETE/u);
  });

  it("retries serialization/deadlock at most twice then maps safe conflicts/outages", async () => {
    let attempts = 0; const retries: string[] = [];
    const succeeds: PostgresTransactionProvider = { transaction: async (operation) => { attempts += 1; if (attempts < 3) throw Object.assign(new Error("retry"), { code: "40001" }); return operation(executor); } };
    await expect(withPostgresTransactionRetry(succeeds, async () => "ok", (_attempt, code) => retries.push(code))).resolves.toBe("ok");
    expect(attempts).toBe(3); expect(retries).toEqual(["40001", "40001"]);
    const fails = (code: string): PostgresTransactionProvider => ({ transaction: async () => { throw Object.assign(new Error("fail"), { code }); } });
    await expect(withPostgresTransactionRetry(fails("40001"), async () => "never")).rejects.toMatchObject({ status: 409, code: "WRITE_CONFLICT" } satisfies Partial<Tf03ApiError>);
    await expect(withPostgresTransactionRetry(fails("40P01"), async () => "never")).rejects.toMatchObject({ status: 503, code: "DATABASE_TEMPORARILY_UNAVAILABLE" } satisfies Partial<Tf03ApiError>);
    await expect(withPostgresTransactionRetry(fails("08006"), async () => "never")).rejects.toMatchObject({ status: 503, code: "DATABASE_TEMPORARILY_UNAVAILABLE" } satisfies Partial<Tf03ApiError>);
  });
});

