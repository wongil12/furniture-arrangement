import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const repositoryRoot = resolve(import.meta.dirname, "../..");
const verifier = join(repositoryRoot, "scripts/verify-migration-recovery.mjs");
const template = join(repositoryRoot, "infra/production/database/recovery-migration-evidence.template.json");
const migrationsDirectory = join(repositoryRoot, "infra/migrations");

function verify(...arguments_) {
  return spawnSync(process.execPath, [verifier, ...arguments_], { cwd: repositoryRoot, encoding: "utf8" });
}

async function currentLedger() {
  const fileNames = (await readdir(migrationsDirectory)).filter((name) => /^\d{4}_[a-z0-9_]+\.sql$/u.test(name)).sort();
  return Promise.all(fileNames.map(async (fileName) => {
    const sql = await readFile(join(migrationsDirectory, fileName), "utf8");
    return {
      id: fileName.slice(0, 4),
      fileName,
      checksum: createHash("sha256").update(sql, "utf8").digest("hex"),
      ddlTransaction: /^-- ddl-transaction: (on|off)$/mu.exec(sql)?.[1]
    };
  }));
}

async function syntheticEvidence() {
  return {
    schemaVersion: "tf08-recovery-migration-evidence/v1",
    evidenceState: "SYNTHETIC_TEST_ONLY",
    pool: { dbMaxConnections: 100, apiReplicaCount: 2, apiPoolMaxConnections: 30, adminReserveConnections: 5, migrationReserveConnections: 10, configuredAllocatedConnections: 75, minimumUnallocatedConnections: 25 },
    execution: { targetClassification: "ISOLATED_NON_LIVE", dataClassification: "SYNTHETIC_OR_ANONYMIZED", operatorRunReference: "test-only-no-cloud-call", measuredAtUtc: "2026-08-10T00:10:00Z" },
    pitrRestore: {
      sourceDataCutoffUtc: "2026-08-10T00:00:20Z",
      restoredPointUtc: "2026-08-10T00:00:00Z",
      restoreStartedUtc: "2026-08-10T00:01:00Z",
      restoreReadyUtc: "2026-08-10T00:03:30Z",
      measuredRpoSeconds: 20,
      measuredRtoSeconds: 150,
      restoredRelationChecksums: [{ relation: "synthetic_restore_check", rowCount: 0, checksum: "a".repeat(64) }]
    },
    migration: {
      apiRuntimeRole: "furniture_app",
      migrationRole: "furniture_migrator",
      advisoryLock: { mechanism: "pg_advisory_lock", namespace: "furniture-arrangement:migrations:v1", acquired: true, released: true },
      migrationLedger: await currentLedger(),
      compatibility: { oldApiReadsP0V1: true, newApiReadsLegacyP0V1: true, apiRollbackDrillPassed: true, immutableSnapshotAndAuditPreserved: true, contractDeferredUntilOldApiDrained: true },
      rollback: { destructiveDownMigrationExecuted: false, protectedRelationsPreserved: true }
    }
  };
}

async function withEvidence(evidence, assertion) {
  const directory = await mkdtemp(join(tmpdir(), "tf08-recovery-"));
  const path = join(directory, "evidence.json");
  try {
    await writeFile(path, `${JSON.stringify(evidence, null, 2)}\n`, "utf8");
    await assertion(path);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test("template is structurally safe but normal verification rejects its missing measured evidence", async () => {
  const templateCheck = verify("--evidence", template, "--check-template");
  assert.equal(templateCheck.status, 0, templateCheck.stderr);
  const normalCheck = verify("--evidence", template);
  assert.notEqual(normalCheck.status, 0);
  assert.match(normalCheck.stderr, /not executed cloud evidence/i);
});

test("synthetic fixture exercises a complete isolated restore and migration ledger without becoming release evidence", async () => {
  await withEvidence(await syntheticEvidence(), async (path) => {
    const releaseCheck = verify("--evidence", path);
    assert.notEqual(releaseCheck.status, 0);
    assert.match(releaseCheck.stderr, /not release evidence/i);
    const testCheck = verify("--evidence", path, "--allow-synthetic-test");
    assert.equal(testCheck.status, 0, testCheck.stderr);
    assert.match(testCheck.stdout, /not release evidence/i);
  });
});

test("missing RPO/RTO, invalid reserve, role collision, and checksum drift fail closed", async () => {
  const cases = [
    ["missing RPO", (evidence) => { evidence.pitrRestore.measuredRpoSeconds = null; }, /measuredRpoSeconds/],
    ["invalid pool", (evidence) => { evidence.pool.minimumUnallocatedConnections = 0; }, /minimumUnallocatedConnections/],
    ["identity collision", (evidence) => { evidence.migration.migrationRole = evidence.migration.apiRuntimeRole; }, /distinct/],
    ["checksum drift", (evidence) => { evidence.migration.migrationLedger[0].checksum = "0".repeat(64); }, /ledger drift/]
  ];
  for (const [name, mutate, expected] of cases) {
    const evidence = await syntheticEvidence();
    mutate(evidence);
    await withEvidence(evidence, async (path) => {
      const result = verify("--evidence", path, "--allow-synthetic-test");
      assert.notEqual(result.status, 0, name);
      assert.match(result.stderr, expected, name);
    });
  }
});
