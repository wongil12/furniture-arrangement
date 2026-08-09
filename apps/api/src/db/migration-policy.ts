import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";

export type DdlTransactionMode = "on" | "off";

export interface Migration {
  readonly id: string;
  readonly fileName: string;
  readonly sql: string;
  readonly checksum: string;
  readonly ddlTransaction: DdlTransactionMode;
}

export interface AppliedMigration {
  readonly id: string;
  readonly checksum: string;
  readonly ddlTransaction: DdlTransactionMode;
}

const FILE_NAME = /^(\d{4})_[a-z0-9_]+\.sql$/;
const DDL_MARKER = /^-- ddl-transaction: (on|off)$/m;
const PROTECTED_RELATION = /(?:layout_snapshots|snapshot_(?:walls|structures|furniture|placements)|audit_events|feedback_status_events|report_status_events)/i;

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function parseMigration(fileName: string, sql: string): Migration {
  const match = FILE_NAME.exec(basename(fileName));
  if (!match) throw new Error(`Invalid migration filename: ${fileName}`);
  const firstMeaningfulLine = sql.split(/\r?\n/u).find((line) => line.trim().length > 0)?.trim();
  const marker = firstMeaningfulLine ? DDL_MARKER.exec(firstMeaningfulLine) : null;
  if (!marker) throw new Error(`${fileName} must start with -- ddl-transaction: on|off`);
  return { id: match[1]!, fileName: basename(fileName), sql, checksum: sha256(sql), ddlTransaction: marker[1] as DdlTransactionMode };
}

export async function discoverMigrations(directory: string): Promise<readonly Migration[]> {
  const names = (await readdir(directory)).filter((name) => FILE_NAME.test(name)).sort();
  const migrations = await Promise.all(names.map(async (name) => parseMigration(name, await readFile(join(directory, name), "utf8"))));
  const ids = migrations.map(({ id }) => id);
  if (new Set(ids).size !== ids.length) throw new Error("Migration IDs must be unique");
  return migrations;
}

export function validateAppliedMigrations(migrations: readonly Migration[], applied: readonly AppliedMigration[]): void {
  const available = new Map(migrations.map((migration) => [migration.id, migration]));
  for (const row of applied) {
    const migration = available.get(row.id);
    if (!migration) throw new Error(`Database contains unknown migration ${row.id}`);
    if (migration.checksum !== row.checksum) throw new Error(`Migration checksum mismatch for ${row.id}`);
    if (migration.ddlTransaction !== row.ddlTransaction) throw new Error(`Migration DDL policy mismatch for ${row.id}`);
  }
}

export function assertProductionDownMigrationSafe(sql: string): void {
  const destructive = /\b(?:drop\s+(?:table|schema)|truncate\s+(?:table\s+)?|delete\s+from)\b/iu.test(sql);
  if (destructive && PROTECTED_RELATION.test(sql)) throw new Error("Production down migration cannot destroy immutable Snapshot/audit/event data");
}
