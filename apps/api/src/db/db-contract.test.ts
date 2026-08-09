import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { approvedPostgresImage } from "./postgres-contract.integration.js";

const readMigration = (name: string) => readFile(fileURLToPath(new URL(`../../../../infra/migrations/${name}`, import.meta.url)), "utf8");

describe("TF-02 PostgreSQL contract (static)", () => {
  it("consumes the approved digest-pinned PostgreSQL 18.4 Compose image", async () => {
    expect(await approvedPostgresImage()).toBe("postgres:18.4-bookworm@sha256:882236b897e39051d2368c5ccc6cda944904723506b2dfc97f2a8f5bc9afa382");
  });
  it("declares physical FK, XOR, unique, and partial-index guards", async () => {
    const sql = await readMigration("0001_tf02_schema.sql");
    expect(sql).toMatch(/FOREIGN KEY\(post_id,base_layout_snapshot_id\) REFERENCES posts\(id,layout_snapshot_id\)/);
    expect(sql).toMatch(/FOREIGN KEY\(feedback_id,post_id\) REFERENCES feedback\(id,post_id\)/);
    expect(sql).toMatch(/FOREIGN KEY\(base_layout_snapshot_id,snapshot_furniture_id\) REFERENCES snapshot_furniture/);
    expect(sql).toMatch(/width_mm bigint NOT NULL CHECK\(width_mm BETWEEN 100 AND 10000\)/);
    expect(sql).toMatch(/depth_mm bigint NOT NULL CHECK\(depth_mm BETWEEN 100 AND 10000\)/);
    expect(sql.match(/CHECK\(num_nonnulls\(/g)).toHaveLength(5);
    expect(sql).toMatch(/CREATE UNIQUE INDEX drafts_published_post_unique/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX audit_takedown_target_post_idx[\s\S]*WHERE action='CONTENT_TAKEN_DOWN'/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX audit_takedown_target_comment_idx/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX audit_takedown_target_proposal_idx/);
    expect(sql).toMatch(/UNIQUE\(feedback_id,revision\)/);
    expect(sql).toMatch(/UNIQUE\(report_id,revision\)/);
    expect(sql).toMatch(/retention_policy_version integer/);
  });
  it("declares immutable, complete-set, subtype, target-audit, and restricted projection guards", async () => {
    const sql = await readMigration("0002_tf02_guards.sql");
    expect(sql).toMatch(/CREATE FUNCTION deny_mutation/);
    expect(sql).toMatch(/DEFERRABLE INITIALLY DEFERRED[\s\S]*check_feedback_subtype/);
    expect(sql).toMatch(/check_proposal_placement_set/);
    expect(sql).toMatch(/check_actioned_report/);
    expect(sql).toMatch(/check_takedown_audit/);
    expect(sql).toMatch(/REVOKE SELECT ON audit_events,author_withdrawals FROM furniture_app/);
    expect(sql).toMatch(/REVOKE ALL ON schema_migrations FROM furniture_app,furniture_auditor/);
    const appAuditProjection = sql.match(/GRANT SELECT\(([^)]*)\) ON audit_events TO furniture_app/)?.[1] ?? "";
    expect(appAuditProjection).not.toContain("reason_note");
    expect(sql).toMatch(/GRANT SELECT\([^)]*reason_note[^)]*\) ON audit_events TO furniture_auditor/);
  });
});
