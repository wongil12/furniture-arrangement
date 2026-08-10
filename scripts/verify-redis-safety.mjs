#!/usr/bin/env node
/**
 * Read-only TF-08 Redis safety-contract verifier. It reads local JSON only;
 * it never opens a Redis, cloud, database, shell, or network connection.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const arguments_ = process.argv.slice(2);
if (arguments_.length !== 0 && (arguments_.length !== 2 || arguments_[0] !== "--redis-dir")) {
  throw new Error("usage: node scripts/verify-redis-safety.mjs [--redis-dir <directory>]");
}
const redisDirectory = arguments_.length === 0 ? resolve(root, "infra/production/redis") : resolve(arguments_[1]);
const readJson = (name) => JSON.parse(readFileSync(resolve(redisDirectory, name), "utf8"));
const contract = readJson("redis-safety-contract.json");
const fixtures = readJson("redis-safety-fixtures.json");
const failures = [];
const requiredSafetyCommands = ["COMMENT", "PROPOSAL", "REPORT"];
const requiredUnsafeStates = [
  "REDIS_UNAVAILABLE",
  "RESERVATION_STATE_LOST",
  "RESERVATION_HEALTH_INDETERMINATE",
  "MOVED_OR_SLOT_MISMATCH",
  "MALFORMED_OR_CROSS_SLOT_KEY",
  "REDIS_RESTART_OR_FAILOVER_UNVERIFIED"
];
const requiredUpgradeControls = ["CLUSTER_AWARE_CLIENT", "MOVED_HANDLING", "ONE_HASH_TAG_PER_ATOMIC_RESERVATION"];

function require(condition, message) {
  if (!condition) failures.push(message);
}

function sameArray(actual, expected) {
  return Array.isArray(actual) && actual.length === expected.length && actual.every((value, index) => value === expected[index]);
}

function scopeHashTag(key) {
  if (typeof key !== "string") return undefined;
  const match = /^rate:\{([a-f0-9]{64})\}:[a-z]+$/u.exec(key);
  return match?.[1];
}

function oneSafeSlot(keys) {
  if (!Array.isArray(keys) || keys.length !== 1) return false;
  return scopeHashTag(keys[0]) !== undefined;
}

function expectedOutcome(fixture) {
  if (fixture.requestKind === "STORED_IDEMPOTENCY_REPLAY") {
    if (fixture.postgresqlIdempotencyRecord !== true || fixture.requestHashMatches !== true) return "REJECT_409_IDEMPOTENCY_CONFLICT";
    return fixture.redisReservationAttempted === false ? "REPLAY_ACCEPT_WITHOUT_REDIS_RESERVATION" : "REJECT_503_SAFETY_DEPENDENCY_UNAVAILABLE";
  }
  if (!requiredSafetyCommands.includes(fixture.command)) return "ACCEPT_WITHOUT_REDIS_RESERVATION";
  if (fixture.reservationHealth !== "SAFE" || !oneSafeSlot(fixture.reservationKeys)) return "REJECT_503_SAFETY_DEPENDENCY_UNAVAILABLE";
  return "ACCEPT_WITH_REDIS_RESERVATION";
}

require(contract.schemaVersion === "tf08-redis-safety-contract/v1", "schemaVersion must be tf08-redis-safety-contract/v1");
require(contract.evidenceState === "TEMPLATE", "contract must remain TEMPLATE evidence, not provider proof");
require(contract.executionBoundary?.kind === "STATIC_CONTRACT_ONLY", "execution boundary must remain static only");
for (const value of ["network", "cloud", "redis"]) require(contract.executionBoundary?.[value] === "NOT_RUN", `executionBoundary.${value} must be NOT_RUN`);
require(contract.topology?.region === "ap-northeast-2", "topology must retain DEC-015 Seoul region");
require(contract.topology?.clusterMode === "disabled", "cluster mode must be disabled at P0");
require(contract.topology?.primaryCount === 1, "P0 topology requires one primary");
require(contract.topology?.replicaCount >= 1 && contract.topology?.replicaInDistinctAvailabilityZone === true, "P0 topology requires a replica in a distinct availability zone");
require(contract.topology?.automaticFailover === true, "P0 topology requires automatic failover");
require(contract.topology?.endpointKind === "single-primary-endpoint", "P0 topology requires one primary endpoint");
require(contract.topology?.providerConfigurationEvidence === null, "static template must not claim provider configuration evidence");
require(sameArray(contract.reservation?.affectedNewSafetyCommands, requiredSafetyCommands), "affected new safety commands must be Comment, Proposal, Report only");
require(sameArray(contract.reservation?.productTruthStores, ["POSTGRESQL"]), "PostgreSQL must remain the product-truth store");
require(sameArray(contract.reservation?.notStoredInRedis, ["AUDIT", "IDEMPOTENCY", "PRODUCT_STATE", "SESSIONS"]), "Redis cannot contain product truth, audit, idempotency, or sessions");
require(contract.reservation?.atomicOperation === "single-key-lua-or-function", "reservation must be a single-key atomic operation");
require(contract.reservation?.keyTemplate === "rate:{scopeHash}:operation", "reservation key must use the approved one-tag template");
require(contract.reservation?.scopeHashAlgorithm === "SHA-256", "scope hash must use SHA-256");
require(contract.reservation?.singleHashTagPerReservation === true, "each reservation must use exactly one hash tag");
require(sameArray(contract.reservation?.clusterModeUpgradeRequires, requiredUpgradeControls), "cluster-mode upgrade controls must retain client, MOVED, and one-slot safeguards");
require(contract.reservation?.longestEffectiveReservationWindowSeconds === null, "template must not claim a measured reservation window");
require(contract.safetyFence?.httpStatus === 503 && contract.safetyFence?.errorCode === "SAFETY_DEPENDENCY_UNAVAILABLE", "unsafe reservation state must fail closed with the approved 503 code");
require(sameArray(contract.safetyFence?.rejectNewSafetyCommandWhen, requiredUnsafeStates), "all state-loss, availability, and slot unsafe states must fence new safety commands");
require(contract.safetyFence?.storedIdempotencyReplay?.postgresqlRecordRequired === true, "replay requires a PostgreSQL idempotency record");
require(contract.safetyFence?.storedIdempotencyReplay?.matchingRequestHashRequired === true, "replay requires a matching request hash");
require(contract.safetyFence?.storedIdempotencyReplay?.redisReservationAttempted === false, "stored replay must not reserve Redis quota again");
require(sameArray(contract.safetyFence?.reopenRequires, ["RECORDED_SAFE_STATE_EVIDENCE", "OPERATOR_APPROVED_QUARANTINE_AT_LEAST_LONGEST_RESERVATION_WINDOW"]), "reopen must require recorded safe state or an adequate approved quarantine");
require(Array.isArray(fixtures) && fixtures.length >= 9, "static fixtures must cover the Redis safety boundary");
for (const fixture of fixtures) {
  require(typeof fixture.id === "string" && fixture.id.length > 0, "each fixture requires an id");
  require(expectedOutcome(fixture) === fixture.expected, `${fixture.id}: expected ${fixture.expected}, got ${expectedOutcome(fixture)}`);
}

if (failures.length > 0) {
  for (const failure of failures) process.stderr.write(`FAIL ${failure}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`PASS TF-08 Redis safety contract: ${fixtures.length} static fixtures cover healthy reservation, outage, state loss, restart/failover, one-slot safety, and stored replay; no Redis, cloud, database, or network calls made.\n`);
}
