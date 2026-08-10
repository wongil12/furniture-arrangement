#!/usr/bin/env node
/**
 * Read-only TF-08 recovery/migration evidence verifier.
 * It intentionally has no cloud, database, shell, or network integration.
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const DEFAULT_MIGRATIONS_DIRECTORY = resolve(SCRIPT_DIRECTORY, "../infra/migrations");
const MIGRATION_FILE_NAME = /^(\d{4})_[a-z0-9_]+\.sql$/u;
const DDL_MARKER = /^-- ddl-transaction: (on|off)$/mu;
const EVIDENCE_SCHEMA = "tf08-recovery-migration-evidence/v1";

function fail(message) {
  throw new Error(`TF-08 recovery/migration evidence rejected: ${message}`);
}

function object(value, label) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) fail(`${label} must be an object`);
  return value;
}

function array(value, label) {
  if (!Array.isArray(value)) fail(`${label} must be an array`);
  return value;
}

function string(value, label) {
  if (typeof value !== "string" || value.trim().length === 0) fail(`${label} must be a non-empty string`);
  return value;
}

function integer(value, label, minimum = 0) {
  if (!Number.isSafeInteger(value) || value < minimum) fail(`${label} must be an integer >= ${minimum}`);
  return value;
}

function boolean(value, label) {
  if (value !== true && value !== false) fail(`${label} must be boolean`);
  return value;
}

function isoTime(value, label) {
  const text = string(value, label);
  const timestamp = Date.parse(text);
  if (Number.isNaN(timestamp) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/u.test(text)) fail(`${label} must be an ISO-8601 UTC timestamp`);
  return timestamp;
}

function assertNull(value, label) {
  if (value !== null) fail(`${label} must be null in TEMPLATE evidence`);
}

function validatePool(pool) {
  const value = object(pool, "pool");
  const dbMax = integer(value.dbMaxConnections, "pool.dbMaxConnections", 1);
  const replicas = integer(value.apiReplicaCount, "pool.apiReplicaCount", 1);
  const apiMax = integer(value.apiPoolMaxConnections, "pool.apiPoolMaxConnections", 1);
  const adminReserve = integer(value.adminReserveConnections, "pool.adminReserveConnections", 1);
  const migrationReserve = integer(value.migrationReserveConnections, "pool.migrationReserveConnections", 1);
  const allocated = replicas * apiMax + adminReserve + migrationReserve;
  if (integer(value.configuredAllocatedConnections, "pool.configuredAllocatedConnections", 1) !== allocated) fail("pool.configuredAllocatedConnections does not match the bounded reserve equation");
  if (allocated >= dbMax) fail("pool reserve equation must leave at least one database connection unallocated");
  if (integer(value.minimumUnallocatedConnections, "pool.minimumUnallocatedConnections", 1) !== dbMax - allocated) fail("pool.minimumUnallocatedConnections does not match the bounded reserve equation");
}

async function sourceLedger(migrationsDirectory) {
  const names = (await readdir(migrationsDirectory)).filter((name) => MIGRATION_FILE_NAME.test(name)).sort();
  if (names.length === 0) fail("no migration source files were found");
  return Promise.all(names.map(async (fileName) => {
    const sql = await readFile(join(migrationsDirectory, fileName), "utf8");
    const id = MIGRATION_FILE_NAME.exec(fileName)?.[1];
    const firstMeaningful = sql.split(/\r?\n/u).find((line) => line.trim().length > 0)?.trim();
    const ddlTransaction = firstMeaningful ? DDL_MARKER.exec(firstMeaningful)?.[1] : undefined;
    if (!id || (ddlTransaction !== "on" && ddlTransaction !== "off")) fail(`migration source ${fileName} lacks a valid DDL marker`);
    return {
      id,
      fileName,
      checksum: createHash("sha256").update(sql, "utf8").digest("hex"),
      ddlTransaction
    };
  }));
}

function validateTemplate(evidence) {
  if (evidence.evidenceState !== "TEMPLATE") fail("--check-template requires evidenceState TEMPLATE");
  validatePool(evidence.pool);
  const execution = object(evidence.execution, "execution");
  if (execution.targetClassification !== "UNBOUND_TEMPLATE" || execution.dataClassification !== "UNBOUND_TEMPLATE") fail("TEMPLATE execution classification must remain unbound");
  assertNull(execution.operatorRunReference, "execution.operatorRunReference");
  assertNull(execution.measuredAtUtc, "execution.measuredAtUtc");
  const restore = object(evidence.pitrRestore, "pitrRestore");
  for (const key of ["sourceDataCutoffUtc", "restoredPointUtc", "restoreStartedUtc", "restoreReadyUtc", "measuredRpoSeconds", "measuredRtoSeconds"]) assertNull(restore[key], `pitrRestore.${key}`);
  if (array(restore.restoredRelationChecksums, "pitrRestore.restoredRelationChecksums").length !== 0) fail("TEMPLATE must not contain restore checksum results");
  const migration = object(evidence.migration, "migration");
  if (string(migration.apiRuntimeRole, "migration.apiRuntimeRole") === string(migration.migrationRole, "migration.migrationRole")) fail("TEMPLATE must name a migration role distinct from the API runtime role");
  const lock = object(migration.advisoryLock, "migration.advisoryLock");
  if (lock.mechanism !== "pg_advisory_lock" || lock.namespace !== "furniture-arrangement:migrations:v1") fail("TEMPLATE must retain the approved advisory lock policy");
  assertNull(lock.acquired, "migration.advisoryLock.acquired");
  assertNull(lock.released, "migration.advisoryLock.released");
  if (array(migration.migrationLedger, "migration.migrationLedger").length !== 0) fail("TEMPLATE must not contain an executed migration ledger");
  for (const [group, fields] of Object.entries({ compatibility: ["oldApiReadsP0V1", "newApiReadsLegacyP0V1", "apiRollbackDrillPassed", "immutableSnapshotAndAuditPreserved", "contractDeferredUntilOldApiDrained"], rollback: ["destructiveDownMigrationExecuted", "protectedRelationsPreserved"] })) {
    const details = object(migration[group], `migration.${group}`);
    for (const field of fields) assertNull(details[field], `migration.${group}.${field}`);
  }
}

function validateRestore(evidence) {
  const execution = object(evidence.execution, "execution");
  if (execution.targetClassification !== "ISOLATED_NON_LIVE") fail("execution.targetClassification must be ISOLATED_NON_LIVE");
  if (execution.dataClassification !== "SYNTHETIC_OR_ANONYMIZED") fail("execution.dataClassification must be SYNTHETIC_OR_ANONYMIZED");
  string(execution.operatorRunReference, "execution.operatorRunReference");
  isoTime(execution.measuredAtUtc, "execution.measuredAtUtc");
  const restore = object(evidence.pitrRestore, "pitrRestore");
  const sourceCutoff = isoTime(restore.sourceDataCutoffUtc, "pitrRestore.sourceDataCutoffUtc");
  const restoredPoint = isoTime(restore.restoredPointUtc, "pitrRestore.restoredPointUtc");
  const restoreStarted = isoTime(restore.restoreStartedUtc, "pitrRestore.restoreStartedUtc");
  const restoreReady = isoTime(restore.restoreReadyUtc, "pitrRestore.restoreReadyUtc");
  const rpo = integer(restore.measuredRpoSeconds, "pitrRestore.measuredRpoSeconds", 0);
  const rto = integer(restore.measuredRtoSeconds, "pitrRestore.measuredRtoSeconds", 0);
  if (restoredPoint > sourceCutoff) fail("pitrRestore.restoredPointUtc cannot be newer than sourceDataCutoffUtc");
  if (restoreReady < restoreStarted) fail("pitrRestore.restoreReadyUtc cannot precede restoreStartedUtc");
  if (rpo !== Math.floor((sourceCutoff - restoredPoint) / 1000)) fail("pitrRestore.measuredRpoSeconds does not match the recorded timestamps");
  if (rto !== Math.floor((restoreReady - restoreStarted) / 1000)) fail("pitrRestore.measuredRtoSeconds does not match the recorded timestamps");
  const checksums = array(restore.restoredRelationChecksums, "pitrRestore.restoredRelationChecksums");
  if (checksums.length === 0) fail("pitrRestore.restoredRelationChecksums must contain isolated restore results");
  for (const [index, entry] of checksums.entries()) {
    const item = object(entry, `pitrRestore.restoredRelationChecksums[${index}]`);
    string(item.relation, `pitrRestore.restoredRelationChecksums[${index}].relation`);
    integer(item.rowCount, `pitrRestore.restoredRelationChecksums[${index}].rowCount`, 0);
    if (!/^[a-f0-9]{64}$/u.test(string(item.checksum, `pitrRestore.restoredRelationChecksums[${index}].checksum`))) fail(`pitrRestore.restoredRelationChecksums[${index}].checksum must be SHA-256 hex`);
  }
}

async function validateMigration(evidence, migrationsDirectory) {
  const migration = object(evidence.migration, "migration");
  const apiRole = string(migration.apiRuntimeRole, "migration.apiRuntimeRole");
  const migrationRole = string(migration.migrationRole, "migration.migrationRole");
  if (apiRole === migrationRole) fail("migration.migrationRole must be distinct from migration.apiRuntimeRole");
  const lock = object(migration.advisoryLock, "migration.advisoryLock");
  if (lock.mechanism !== "pg_advisory_lock" || lock.namespace !== "furniture-arrangement:migrations:v1") fail("migration.advisoryLock does not match the approved lock policy");
  if (boolean(lock.acquired, "migration.advisoryLock.acquired") !== true || boolean(lock.released, "migration.advisoryLock.released") !== true) fail("migration advisory lock must be acquired and released by the dedicated migration identity");
  const expected = await sourceLedger(migrationsDirectory);
  const actual = array(migration.migrationLedger, "migration.migrationLedger");
  if (actual.length !== expected.length) fail("migration.migrationLedger does not cover exactly the migration source set");
  const actualById = new Map();
  for (const [index, entry] of actual.entries()) {
    const item = object(entry, `migration.migrationLedger[${index}]`);
    const id = string(item.id, `migration.migrationLedger[${index}].id`);
    if (actualById.has(id)) fail(`migration.migrationLedger repeats migration ${id}`);
    actualById.set(id, item);
  }
  for (const entry of expected) {
    const item = actualById.get(entry.id);
    if (!item || item.fileName !== entry.fileName || item.checksum !== entry.checksum || item.ddlTransaction !== entry.ddlTransaction) fail(`migration ledger drift for ${entry.fileName}`);
  }
  const compatibility = object(migration.compatibility, "migration.compatibility");
  for (const field of ["oldApiReadsP0V1", "newApiReadsLegacyP0V1", "apiRollbackDrillPassed", "immutableSnapshotAndAuditPreserved", "contractDeferredUntilOldApiDrained"]) {
    if (boolean(compatibility[field], `migration.compatibility.${field}`) !== true) fail(`migration.compatibility.${field} must be true`);
  }
  const rollback = object(migration.rollback, "migration.rollback");
  if (boolean(rollback.destructiveDownMigrationExecuted, "migration.rollback.destructiveDownMigrationExecuted") !== false) fail("destructive down migrations are prohibited");
  if (boolean(rollback.protectedRelationsPreserved, "migration.rollback.protectedRelationsPreserved") !== true) fail("rollback must preserve immutable Snapshot/audit/event data");
}

function usage() {
  return "Usage: node scripts/verify-migration-recovery.mjs --evidence <path> [--migrations-dir <path>] [--check-template] [--allow-synthetic-test]";
}

async function main(arguments_) {
  let evidencePath;
  let migrationsDirectory = DEFAULT_MIGRATIONS_DIRECTORY;
  let checkTemplate = false;
  let allowSyntheticTest = false;
  for (let index = 0; index < arguments_.length; index += 1) {
    const argument = arguments_[index];
    if (argument === "--evidence") evidencePath = arguments_[++index];
    else if (argument === "--migrations-dir") migrationsDirectory = arguments_[++index];
    else if (argument === "--check-template") checkTemplate = true;
    else if (argument === "--allow-synthetic-test") allowSyntheticTest = true;
    else fail(`unknown argument ${argument}; ${usage()}`);
  }
  if (!evidencePath || typeof evidencePath !== "string") fail(`--evidence is required; ${usage()}`);
  const evidence = object(JSON.parse(await readFile(resolve(evidencePath), "utf8")), "evidence");
  if (evidence.schemaVersion !== EVIDENCE_SCHEMA) fail(`schemaVersion must be ${EVIDENCE_SCHEMA}`);
  if (checkTemplate) {
    if (allowSyntheticTest) fail("--allow-synthetic-test cannot be used with --check-template");
    validateTemplate(evidence);
    console.log("PASS template is explicitly non-executed and pool reserve is bounded; it remains ineligible as release evidence.");
    return;
  }
  validatePool(evidence.pool);
  if (evidence.evidenceState === "TEMPLATE") fail("TEMPLATE evidence is not executed cloud evidence; measured isolated RPO/RTO are absent");
  if (evidence.evidenceState === "SYNTHETIC_TEST_ONLY" && !allowSyntheticTest) fail("SYNTHETIC_TEST_ONLY evidence is not release evidence");
  if (evidence.evidenceState !== "EXECUTED_ISOLATED_NON_LIVE" && evidence.evidenceState !== "SYNTHETIC_TEST_ONLY") fail("evidenceState must be EXECUTED_ISOLATED_NON_LIVE");
  await validateRestore(evidence);
  await validateMigration(evidence, resolve(migrationsDirectory));
  console.log(evidence.evidenceState === "SYNTHETIC_TEST_ONLY" ? "PASS synthetic test fixture only; it is not release evidence." : "PASS isolated non-live recovery and migration evidence is internally consistent.");
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
