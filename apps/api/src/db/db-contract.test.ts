import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { approvedPostgresImage } from "./postgres-contract.integration.js";

const readMigration = (name: string) => readFile(fileURLToPath(new URL(`../../../../infra/migrations/${name}`, import.meta.url)), "utf8");
const readPostgresFixture = () => readFile(fileURLToPath(new URL("./postgres-contract.integration.ts", import.meta.url)), "utf8");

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
  it("declares hashed session, one-time OIDC, and allowlisted internal-grant persistence", async () => {
    const sql = await readMigration("0003_tf02b_auth_schema_grants.sql");
    expect(sql).toMatch(/CREATE TABLE internal_role_grants/);
    expect(sql).toMatch(/candidate_roles <@ ARRAY\['USER','MODERATOR','AUDITOR'\]/);
    expect(sql).toMatch(/grant_version BETWEEN 0 AND 9007199254740991/);
    expect(sql).toMatch(/CREATE TABLE auth_sessions/);
    expect(sql).toMatch(/session_hash text NOT NULL UNIQUE CHECK\(session_hash ~ '\^\[0-9a-f\]\{64\}\$'\)/);
    expect(sql).toMatch(/csrf_hash text NOT NULL CHECK\(csrf_hash ~ '\^\[0-9a-f\]\{64\}\$'\)/);
    expect(sql).toMatch(/issued_at<idle_expires_at AND idle_expires_at<=absolute_expires_at/);
    expect(sql).toMatch(/CREATE INDEX auth_sessions_user_active_idx[\s\S]*WHERE revoked_at IS NULL AND rotated_at IS NULL/);
    expect(sql).toMatch(/CREATE TABLE oidc_login_transactions/);
    expect(sql).toMatch(/state_hash text NOT NULL UNIQUE/);
    expect(sql).toMatch(/nonce_hash text NOT NULL UNIQUE/);
    expect(sql).toMatch(/consumed_at IS NULL OR \(consumed_at>=created_at AND consumed_at<expires_at\)/);
    expect(sql).toMatch(/CREATE INDEX oidc_login_transactions_expiry_idx[\s\S]*WHERE consumed_at IS NULL/);
  });
  it("grants only the application columns required by auth and safety commands", async () => {
    const sql = await readMigration("0003_tf02b_auth_schema_grants.sql");
    expect(sql).toMatch(/REVOKE ALL ON internal_role_grants,auth_sessions,oidc_login_transactions\s+FROM PUBLIC,furniture_app,furniture_auditor/);
    expect(sql).toMatch(/GRANT SELECT ON internal_role_grants TO furniture_app/);
    expect(sql).toMatch(/INSERT INTO internal_role_grants\(user_id\)\s+SELECT id FROM user_principals/);
    expect(sql).toMatch(/GRANT INSERT\(user_id\) ON internal_role_grants TO furniture_app/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION valid_internal_roles\(text\[\]\) TO furniture_app/);
    expect(sql).not.toMatch(/GRANT (?:UPDATE|DELETE)[^;]*ON internal_role_grants TO furniture_app/);
    expect(sql).toMatch(/GRANT UPDATE\(idle_expires_at,revoked_at,rotated_at\)\s+ON auth_sessions TO furniture_app/);
    expect(sql).toMatch(/GRANT UPDATE\(consumed_at\) ON oidc_login_transactions TO furniture_app/);
    expect(sql).toMatch(/REVOKE UPDATE ON feedback,reports FROM furniture_app/);
    expect(sql).toMatch(/GRANT UPDATE\(reception_status,status_revision,status_changed_at,status_changed_by\)\s+ON feedback TO furniture_app/);
    expect(sql).toMatch(/GRANT UPDATE\(status,revision,assigned_moderator_id,status_changed_at,linked_takedown_audit_id\)\s+ON reports TO furniture_app/);
    expect(sql).not.toMatch(/GRANT UPDATE\([^)]*(?:kind|author_id|post_id|reason_code|details)[^)]*\)/);
  });
  it("runs the existing-principal backfill before app bootstrap and full replay", async () => {
    const [sql, fixture] = await Promise.all([
      readMigration("0003_tf02b_auth_schema_grants.sql"),
      readPostgresFixture(),
    ]);
    expect(sql).toMatch(/INSERT INTO internal_role_grants\(user_id\)\s+SELECT id FROM user_principals/);
    expect(fixture).toMatch(/migrations\.map\(\(\{ id \}\) => id\)\.join\(","\) !== "0001,0002,0003"/);
    expect(fixture).toMatch(/const baselineMigrations = migrations\.slice\(0, 2\)/);
    expect(fixture).toMatch(/principal_count !== "1" \|\| !remediationPrecondition\.rows\[0\]\?\.grant_table_absent/);
    expect(fixture).toMatch(/backfilledGrant\.grant_version !== "0" \|\| backfilledGrant\.roles\.join\(","\) !== "USER"/);
    expect(fixture).toMatch(/backfilledGrant\.row_count !== "1"/);
    const sequence = [
      "const baselineApplied = await applyMigrations",
      "INSERT INTO user_principals(id) VALUES('00000000-0000-0000-0000-000000000001')",
      "const remediationPrecondition",
      "const remediationApplied = await applyMigrations",
      "const backfill = await client.query",
      "SET ROLE furniture_app",
      "Default USER grant bootstrap invariant failed",
      "const replayApplied = await applyMigrations",
    ].map((marker) => fixture.indexOf(marker));
    expect(sequence.every((position) => position >= 0)).toBe(true);
    expect(sequence).toEqual([...sequence].sort((left, right) => left - right));
  });
});
