import type { PoolClient } from "pg";
import { validateAppliedMigrations, type AppliedMigration, type Migration } from "./migration-policy.js";

const ADVISORY_LOCK_NAMESPACE = "furniture-arrangement:migrations:v1";

export interface MigrationRunOptions {
  readonly environment: "development" | "test" | "production";
  readonly allowNonTransactional?: boolean;
  readonly lockTimeoutMs?: number;
  readonly statementTimeoutMs?: number;
}

async function ensureLedger(client: PoolClient): Promise<void> {
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id text PRIMARY KEY,
    file_name text NOT NULL UNIQUE,
    checksum text NOT NULL CHECK(checksum ~ '^[0-9a-f]{64}$'),
    ddl_transaction text NOT NULL CHECK(ddl_transaction IN ('on','off')),
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);
}

async function loadApplied(client: PoolClient): Promise<readonly AppliedMigration[]> {
  const result = await client.query<{ id: string; checksum: string; ddl_transaction: "on" | "off" }>("SELECT id,checksum,ddl_transaction FROM schema_migrations ORDER BY id");
  return result.rows.map((row) => ({ id: row.id, checksum: row.checksum, ddlTransaction: row.ddl_transaction }));
}

async function recordMigration(client: PoolClient, migration: Migration): Promise<void> {
  await client.query("INSERT INTO schema_migrations(id,file_name,checksum,ddl_transaction) VALUES($1,$2,$3,$4)", [migration.id, migration.fileName, migration.checksum, migration.ddlTransaction]);
}

export async function applyMigrations(client: PoolClient, migrations: readonly Migration[], options: MigrationRunOptions): Promise<readonly string[]> {
  const lockTimeoutMs = options.lockTimeoutMs ?? 10_000;
  const statementTimeoutMs = options.statementTimeoutMs ?? 60_000;
  if (!Number.isSafeInteger(lockTimeoutMs) || lockTimeoutMs <= 0 || !Number.isSafeInteger(statementTimeoutMs) || statementTimeoutMs <= 0) throw new Error("Migration timeouts must be positive safe integers");
  await client.query("SELECT pg_advisory_lock(hashtextextended($1,0))", [ADVISORY_LOCK_NAMESPACE]);
  try {
    await ensureLedger(client);
    const applied = await loadApplied(client);
    validateAppliedMigrations(migrations, applied);
    const appliedIds = new Set(applied.map(({ id }) => id));
    const completed: string[] = [];
    for (const migration of migrations) {
      if (appliedIds.has(migration.id)) continue;
      if (migration.ddlTransaction === "off" && !options.allowNonTransactional) throw new Error(`Migration ${migration.id} requires explicit allowNonTransactional`);
      if (migration.ddlTransaction === "on") {
        await client.query("BEGIN");
        try {
          await client.query(`SET LOCAL lock_timeout = '${lockTimeoutMs}ms'`);
          await client.query(`SET LOCAL statement_timeout = '${statementTimeoutMs}ms'`);
          await client.query(migration.sql);
          await recordMigration(client, migration);
          await client.query("COMMIT");
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        }
      } else {
        await client.query(`SET lock_timeout = '${lockTimeoutMs}ms'`);
        await client.query(`SET statement_timeout = '${statementTimeoutMs}ms'`);
        try {
          await client.query(migration.sql);
          await recordMigration(client, migration);
        } finally {
          await client.query("RESET lock_timeout");
          await client.query("RESET statement_timeout");
        }
      }
      completed.push(migration.id);
    }
    return completed;
  } finally {
    await client.query("SELECT pg_advisory_unlock(hashtextextended($1,0))", [ADVISORY_LOCK_NAMESPACE]);
  }
}
