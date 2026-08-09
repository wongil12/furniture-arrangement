import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { assertProductionDownMigrationSafe, discoverMigrations, parseMigration, validateAppliedMigrations } from "./migration-policy.js";

const migrationsDirectory = fileURLToPath(new URL("../../../../infra/migrations/", import.meta.url));

describe("migration advisory/checksum/DDL policy", () => {
  it("discovers ordered transactional forward migrations with stable checksums", async () => {
    const migrations = await discoverMigrations(migrationsDirectory);
    expect(migrations.map(({ id }) => id)).toEqual(["0001", "0002", "0003"]);
    expect(migrations.every(({ checksum, ddlTransaction }) => /^[0-9a-f]{64}$/.test(checksum) && ddlTransaction === "on")).toBe(true);
    validateAppliedMigrations(migrations, migrations.map(({ id, checksum, ddlTransaction }) => ({ id, checksum, ddlTransaction })));
  });
  it("rejects checksum drift and missing DDL policy", async () => {
    const sql = await readFile(fileURLToPath(new URL("../../../../infra/migrations/0001_tf02_schema.sql", import.meta.url)), "utf8");
    const migration = parseMigration("0001_tf02_schema.sql", sql);
    expect(() => validateAppliedMigrations([migration], [{ id: migration.id, checksum: "0".repeat(64), ddlTransaction: "on" }])).toThrow(/checksum mismatch/);
    expect(() => parseMigration("0003_missing_marker.sql", "SELECT 1;")).toThrow(/must start/);
  });
  it("rejects destructive production down operations for immutable records", () => {
    expect(() => assertProductionDownMigrationSafe("DROP TABLE layout_snapshots")).toThrow(/cannot destroy/);
    expect(() => assertProductionDownMigrationSafe("DELETE FROM audit_events")).toThrow(/cannot destroy/);
    expect(() => assertProductionDownMigrationSafe("ALTER TABLE drafts ADD COLUMN note text")).not.toThrow();
  });
});
