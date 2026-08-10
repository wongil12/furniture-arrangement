#!/usr/bin/env node
/**
 * Fail-closed TF-08 release-evidence aggregation.
 *
 * This verifier reads only a supplied JSON record. It does not contact a
 * provider, start a load test, inspect an alerting system, or mutate state.
 * A TEMPLATE record is useful for checking that required inputs are declared,
 * but is deliberately ineligible for the normal release-ready path. This
 * repository has no configured verifier for an externally authenticated
 * attestation, so no offline JSON record can produce release-ready PASS.
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const SCHEMA_VERSION = "tf08-release-evidence/v1";
const REQUIRED_GATE_IDS = [
  "tf07-browser-accessibility",
  "tf08-edge-proxy-privacy",
  "tf08-recovery-migration",
  "tf08-load-test",
  "tf08-observability"
];
const TEMPLATE_REQUIRED_INPUTS = [
  "load-target",
  "load-profile-owner",
  "load-measurement-window",
  "alert-owner",
  "alert-escalation-owner",
  "raw-ip-telemetry-review-owner"
];

function fail(message) {
  throw new Error(`TF-08 release evidence rejected: ${message}`);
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
  if (typeof value !== "string" || value.trim() === "") fail(`${label} must be a non-empty string`);
  return value;
}

function nullableNumber(value, label) {
  if (value !== null && (typeof value !== "number" || !Number.isFinite(value))) fail(`${label} must be a finite number or null`);
  return value;
}

function exactIds(items, ids, label) {
  const actual = items.map((item, index) => string(object(item, `${label}[${index}]`).id, `${label}[${index}].id`)).sort();
  if (JSON.stringify(actual) !== JSON.stringify([...ids].sort())) fail(`${label} must declare all and only ${ids.join(", ")}`);
}

function evidenceInputs(manifest) {
  const gates = array(manifest.requiredGates, "requiredGates");
  exactIds(gates, REQUIRED_GATE_IDS, "requiredGates");
  return gates;
}

function validateTemplateInputs(manifest) {
  if (manifest.evidenceState !== "TEMPLATE") fail("--check-template requires evidenceState TEMPLATE");
  const target = object(manifest.releaseTarget, "releaseTarget");
  if (target.classification !== "UNBOUND_TEMPLATE") fail("releaseTarget.classification must be UNBOUND_TEMPLATE in TEMPLATE evidence");
  if (target.releaseReference !== null || target.verifiedAtUtc !== null) fail("TEMPLATE release target must not contain a release reference or verification timestamp");

  for (const [index, gate] of evidenceInputs(manifest).entries()) {
    if (gate.status !== "NOT_RUN") fail(`requiredGates[${index}].status must be NOT_RUN in TEMPLATE evidence`);
    if (gate.evidenceReference !== null || gate.artifactPath !== null || gate.measuredAtUtc !== null || gate.sha256 !== null || gate.provenance !== null) fail(`requiredGates[${index}] must not claim measured evidence in TEMPLATE evidence`);
  }

  const load = object(manifest.loadTest, "loadTest");
  if (load.evidenceState !== "TEMPLATE") fail("loadTest.evidenceState must be TEMPLATE");
  if (load.target !== null || load.profileVersion !== null || load.windowStartedAtUtc !== null || load.windowEndedAtUtc !== null) fail("TEMPLATE load test must not contain a target, profile, or measurement window");
  const loadResults = object(load.results, "loadTest.results");
  for (const key of ["requests", "errorRate", "p95LatencyMs", "peakConcurrentUsers"]) nullableNumber(loadResults[key], `loadTest.results.${key}`);
  if (Object.values(loadResults).some((value) => value !== null)) fail("TEMPLATE load test must not claim result values");

  const observability = object(manifest.observability, "observability");
  if (observability.evidenceState !== "TEMPLATE") fail("observability.evidenceState must be TEMPLATE");
  if (observability.checkedAtUtc !== null || observability.alertConfigurationReference !== null || observability.rawIpTelemetryVerification !== null) fail("TEMPLATE observability must not claim an inspected configuration");
  const inputs = array(observability.requiredInputs, "observability.requiredInputs");
  exactIds(inputs, TEMPLATE_REQUIRED_INPUTS, "observability.requiredInputs");
  for (const [index, input] of inputs.entries()) {
    if (input.owner !== "UNASSIGNED") fail(`observability.requiredInputs[${index}].owner must be UNASSIGNED in TEMPLATE evidence`);
    if (input.value !== null) fail(`observability.requiredInputs[${index}].value must be null in TEMPLATE evidence`);
  }
}

function rejectUnattestedReleaseEvidence(manifest) {
  if (manifest.evidenceState === "TEMPLATE") fail("TEMPLATE evidence is not release-ready evidence");
  for (const [index, gate] of evidenceInputs(manifest).entries()) {
    if (gate.status === "NOT_RUN") fail(`requiredGates[${index}] is NOT RUN`);
    if (gate.status !== "VERIFIED") fail(`requiredGates[${index}].status must be VERIFIED or NOT_RUN`);
  }
  fail("EXTERNAL_ATTESTATION_VERIFIER_NOT_CONFIGURED: release readiness is blocked until a configured verifier authenticates an immutable attestation for the isolated non-live producer, repository/commit, workflow/run, and evidence artifact identities");
}

function usage() {
  return "Usage: node scripts/verify-release-evidence.mjs --manifest <path> [--check-template]";
}

async function main() {
  const args = process.argv.slice(2);
  let manifestPath;
  let checkTemplate = false;
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--manifest") manifestPath = args[++index];
    else if (argument === "--check-template") checkTemplate = true;
    else fail(`unknown argument ${argument}; ${usage()}`);
  }
  if (!manifestPath || typeof manifestPath !== "string") fail(`--manifest is required; ${usage()}`);
  const manifest = object(JSON.parse(await readFile(resolve(manifestPath), "utf8")), "manifest");
  if (manifest.schemaVersion !== SCHEMA_VERSION) fail(`schemaVersion must be ${SCHEMA_VERSION}`);
  if (checkTemplate) {
    validateTemplateInputs(manifest);
    console.log("PASS template declares every release input while claiming no executed load, alert, or release result; it remains ineligible for release readiness.");
    return;
  }
  rejectUnattestedReleaseEvidence(manifest);
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
