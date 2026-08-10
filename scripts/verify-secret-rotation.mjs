#!/usr/bin/env node
/**
 * Read-only TF-08 workload-identity and secret-rotation verifier. It reads
 * local templates only and deliberately has no secret-manager integration.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const arguments_ = process.argv.slice(2);
if (arguments_.length !== 0 && (arguments_.length !== 2 || arguments_[0] !== "--secrets-dir")) {
  throw new Error("usage: node scripts/verify-secret-rotation.mjs [--secrets-dir <directory>]");
}
const secretsDirectory = arguments_.length === 0 ? resolve(root, "infra/production/secrets") : resolve(arguments_[1]);
const readJson = (name) => JSON.parse(readFileSync(resolve(secretsDirectory, name), "utf8"));
const contract = readJson("secret-rotation-contract.json");
const evidence = readJson("secret-rotation-evidence.template.json");
const fixtures = readJson("secret-rotation-fixtures.json");
const failures = [];
const allSecretClasses = [
  "ANONYMOUS_IP_HMAC_MASTER",
  "CHALLENGE_CONFIGURATION",
  "COOKIE_CSRF_SIGNING_MATERIAL",
  "DATABASE_APPLICATION_CREDENTIAL",
  "DATABASE_MIGRATION_CREDENTIAL",
  "OIDC_CONFIGURATION",
  "REDIS_CREDENTIAL"
];
const apiClasses = allSecretClasses.filter((value) => value !== "DATABASE_MIGRATION_CREDENTIAL");
const fixtureIds = [
  "api-current-read",
  "api-previous-overlap-read",
  "migration-cannot-read-api-credential",
  "api-cannot-read-migration-credential",
  "ci-cannot-read-production-secret",
  "revoked-previous-material",
  "anonymous-report-rotation-failure"
];

function require(condition, message) {
  if (!condition) failures.push(message);
}

function sameArray(actual, expected) {
  return Array.isArray(actual) && actual.length === expected.length && actual.every((value, index) => value === expected[index]);
}

function exactKeys(value, expected, label) {
  require(value !== null && typeof value === "object" && !Array.isArray(value), `${label} must be an object`);
  require(sameArray(Object.keys(value ?? {}).sort(), [...expected].sort()), `${label} has an unapproved field; templates may not carry secret values or provider identifiers`);
}

function identity(logicalId) {
  return contract.workloadIdentities?.find((candidate) => candidate.logicalId === logicalId);
}

function expectedOutcome(fixture) {
  const workload = identity(fixture.identity);
  if (!workload || workload.productionSecretRead !== true) return "REJECT";
  if (fixture.rotationState === "REVOKED") return "REJECT";
  if (fixture.rotationState === "ROTATION_FAILED" && fixture.secretClass === "ANONYMOUS_IP_HMAC_MASTER") return "REJECT_503_SAFETY_DEPENDENCY_UNAVAILABLE";
  if (!["AWSCURRENT", "AWSPREVIOUS"].includes(fixture.versionStage)) return "REJECT";
  if (fixture.versionStage === "AWSPREVIOUS" && fixture.rotationState !== "OVERLAP_VERIFIED") return "REJECT";
  return workload.allowedSecretClasses.includes(fixture.secretClass) ? "ALLOW" : "REJECT";
}

function templateHasNoSecretValues(value, path = "template") {
  if (value === null || typeof value === "boolean") return;
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) templateHasNoSecretValues(item, `${path}[${index}]`);
    return;
  }
  if (typeof value === "object") {
    for (const [key, item] of Object.entries(value)) templateHasNoSecretValues(item, `${path}.${key}`);
    return;
  }
  require(typeof value === "string", `${path} must not contain an untyped value`);
  const allowed = new Set([
    "tf08-secret-rotation-evidence/v1",
    "TEMPLATE",
    "UNBOUND_TEMPLATE",
    "ANONYMOUS_IP_HMAC_MASTER"
  ]);
  require(allowed.has(value), `${path} contains an impermissible string; templates may not contain secret values or provider identifiers`);
}

require(contract.schemaVersion === "tf08-secret-rotation-contract/v1", "schemaVersion must be tf08-secret-rotation-contract/v1");
require(contract.evidenceState === "TEMPLATE", "contract must remain TEMPLATE evidence, not provider proof");
exactKeys(contract, ["schemaVersion", "evidenceState", "executionBoundary", "repositorySecretValuePolicy", "workloadIdentities", "rotation"], "contract");
exactKeys(contract.executionBoundary, ["kind", "network", "cloud", "secretManager"], "executionBoundary");
require(contract.executionBoundary?.kind === "STATIC_CONTRACT_ONLY", "execution boundary must remain static only");
for (const value of ["network", "cloud", "secretManager"]) require(contract.executionBoundary?.[value] === "NOT_RUN", `executionBoundary.${value} must be NOT_RUN`);
require(contract.repositorySecretValuePolicy === "NO_SECRET_VALUES", "repository policy must prohibit secret values");
require(Array.isArray(contract.workloadIdentities) && contract.workloadIdentities.length === 3, "exactly API, migration, and CI workload identities are required");
const api = identity("api-runtime");
const migration = identity("migration-job");
const ci = identity("ci");
for (const [index, workload] of (contract.workloadIdentities ?? []).entries()) exactKeys(workload, ["logicalId", "kind", "productionSecretRead", "allowedSecretClasses", "forbiddenSecretClasses"], `workloadIdentities[${index}]`);
require(api?.kind === "WORKLOAD_IDENTITY" && api.productionSecretRead === true, "API must use a production-read workload identity");
require(sameArray(api?.allowedSecretClasses, apiClasses), "API may read only its runtime secret classes");
require(sameArray(api?.forbiddenSecretClasses, ["DATABASE_MIGRATION_CREDENTIAL"]), "API must not read the migration credential");
require(migration?.kind === "WORKLOAD_IDENTITY" && migration.productionSecretRead === true, "migration must use its own production-read workload identity");
require(sameArray(migration?.allowedSecretClasses, ["DATABASE_MIGRATION_CREDENTIAL"]), "migration may read only its dedicated credential");
require(sameArray(migration?.forbiddenSecretClasses, apiClasses), "migration must not read API runtime secret classes");
require(ci?.kind === "WORKLOAD_IDENTITY" && ci.productionSecretRead === false, "CI must have no production-secret read");
require(sameArray(ci?.allowedSecretClasses, []), "CI may not read a production secret class");
require(sameArray(ci?.forbiddenSecretClasses, allSecretClasses), "CI must forbid every production secret class");
require(sameArray(contract.rotation?.versionStages, ["AWSCURRENT", "AWSPREVIOUS"]), "rotation must distinguish current and previous stages");
require(contract.rotation?.overlapRequiredBeforeRevocation === true, "rotation must preserve current/previous overlap before revocation");
require(contract.rotation?.verifiedRolloutRequiredBeforeRevocation === true, "rotation must require verified rollout before revocation");
require(contract.rotation?.oldMaterialRevocationRequired === true, "old material revocation must be required");
require(contract.rotation?.telemetryContainsSecretValues === false, "rotation telemetry must not contain secret values");
exactKeys(contract.rotation, ["versionStages", "overlapRequiredBeforeRevocation", "verifiedRolloutRequiredBeforeRevocation", "oldMaterialRevocationRequired", "telemetryContainsSecretValues", "anonymousReportRotationFailure"], "rotation");
exactKeys(contract.rotation?.anonymousReportRotationFailure, ["secretClass", "httpStatus", "errorCode"], "rotation.anonymousReportRotationFailure");
require(contract.rotation?.anonymousReportRotationFailure?.secretClass === "ANONYMOUS_IP_HMAC_MASTER", "anonymous safety fence must cover the HMAC master");
require(contract.rotation?.anonymousReportRotationFailure?.httpStatus === 503 && contract.rotation?.anonymousReportRotationFailure?.errorCode === "SAFETY_DEPENDENCY_UNAVAILABLE", "critical rotation failure must fail closed with the approved 503 code");
require(evidence.schemaVersion === "tf08-secret-rotation-evidence/v1", "evidence schemaVersion must be tf08-secret-rotation-evidence/v1");
require(evidence.evidenceState === "TEMPLATE", "evidence must remain a non-executed template");
exactKeys(evidence, ["schemaVersion", "evidenceState", "execution", "workloadIdentityVerification", "rotationVerification", "anonymousReportRotationFailure"], "evidence");
exactKeys(evidence.execution, ["targetClassification", "operatorRunReference", "measuredAtUtc"], "evidence.execution");
exactKeys(evidence.rotationVerification, ["currentStageReadVerified", "previousStageOverlapVerified", "verifiedRolloutBeforeRevocation", "oldMaterialRevoked", "telemetryHasNoSecretValues", "lastRotationTelemetryReference"], "evidence.rotationVerification");
exactKeys(evidence.anonymousReportRotationFailure, ["secretClass", "failureObserved", "httpStatus", "errorCode"], "evidence.anonymousReportRotationFailure");
require(evidence.execution?.targetClassification === "UNBOUND_TEMPLATE" && evidence.execution?.operatorRunReference === null && evidence.execution?.measuredAtUtc === null, "template must not claim an executed target or run");
require(Array.isArray(evidence.workloadIdentityVerification) && evidence.workloadIdentityVerification.length === 0, "template must not claim workload identity verification");
for (const value of Object.values(evidence.rotationVerification ?? {})) require(value === null, "template rotation verification must remain null");
for (const [key, value] of Object.entries(evidence.anonymousReportRotationFailure ?? {})) require(key === "secretClass" ? value === "ANONYMOUS_IP_HMAC_MASTER" : value === null, "template anonymous-report failure evidence must remain unexecuted");
templateHasNoSecretValues(evidence);
require(Array.isArray(fixtures) && fixtures.length >= 7, "static fixtures must cover identity, overlap, revocation, and rotation-failure boundaries");
require(sameArray(fixtures?.map((fixture) => fixture.id), fixtureIds), "fixtures must retain the approved non-secret identity and rotation cases");
for (const fixture of fixtures) {
  require(typeof fixture.id === "string" && fixture.id.length > 0, "each fixture requires an id");
  exactKeys(fixture, ["id", "identity", "secretClass", "versionStage", "rotationState", "expected"], `fixture ${fixture.id}`);
  require(expectedOutcome(fixture) === fixture.expected, `${fixture.id}: expected ${fixture.expected}, got ${expectedOutcome(fixture)}`);
}

if (failures.length > 0) {
  for (const failure of failures) process.stderr.write(`FAIL ${failure}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`PASS TF-08 secret contract: ${fixtures.length} static fixtures cover separated workload identities, current/previous overlap, revocation, and critical rotation failure; no secret manager, cloud, database, or network calls made.\n`);
}
