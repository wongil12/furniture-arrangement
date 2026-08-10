#!/usr/bin/env node
/**
 * TF-08 authenticated-attestation contract checker.
 *
 * This is deliberately not an attestation verifier. A JSON file stored in this
 * checkout cannot authenticate its own issuer, signature, or GitHub workflow
 * execution. The only successful mode validates that the checked-in contract
 * remains an explicit NOT RUN template. Normal mode rejects every local
 * candidate, including one that claims complete repository/run/artifact data.
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const SCHEMA_VERSION = "tf08-github-artifact-attestation-contract/v1";
const REQUIRED_BINDING_IDS = ["repository", "commit", "workflow", "run", "artifact"];
const EXPECTED_WORKFLOW_PATH = ".github/workflows/release-attestation-authenticated.yml";
const EXPECTED_SUBJECT_PATH = "workspace/tasks/TASK-20260810-025-tf08-ci-attestation/artifacts/attestation-contract.template.json";
const CHECKOUT_SHA = "11bd71901bbe5b1630ceea73d27597364c9af683";
const ATTEST_SHA = "f7c74d28b9d84cb8768d0b8ca14a4bac6ef463e6";

function fail(message) {
  throw new Error(`TF-08 attestation contract rejected: ${message}`);
}

function object(value, label) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) fail(`${label} must be an object`);
  return value;
}

function string(value, label) {
  if (typeof value !== "string" || value.trim() === "") fail(`${label} must be a non-empty string`);
  return value;
}

function exactIds(items, ids, label) {
  if (!Array.isArray(items)) fail(`${label} must be an array`);
  const actual = items.map((item, index) => string(object(item, `${label}[${index}]`).id, `${label}[${index}].id`)).sort();
  if (JSON.stringify(actual) !== JSON.stringify([...ids].sort())) fail(`${label} must declare all and only ${ids.join(", ")}`);
}

function validateTemplate(contract) {
  if (contract.schemaVersion !== SCHEMA_VERSION) fail(`schemaVersion must be ${SCHEMA_VERSION}`);
  if (contract.evidenceState !== "TEMPLATE_NOT_RUN") fail("evidenceState must be TEMPLATE_NOT_RUN");

  const authentication = object(contract.authentication, "authentication");
  if (authentication.provider !== "github-actions-artifact-attestation") fail("authentication.provider must be github-actions-artifact-attestation");
  if (authentication.issuer !== "https://token.actions.githubusercontent.com") fail("authentication.issuer must be GitHub Actions OIDC issuer");
  if (authentication.signature !== "EXTERNAL_SIGSTORE_BUNDLE_REQUIRED") fail("authentication.signature must require an external Sigstore bundle");
  if (authentication.trustedRoot !== "EXTERNAL_GITHUB_TRUSTED_ROOT_REQUIRED") fail("authentication.trustedRoot must require an external GitHub trusted root");
  if (authentication.localJson !== "REJECTED") fail("authentication.localJson must be REJECTED");

  const bindings = contract.requiredIdentityBindings;
  exactIds(bindings, REQUIRED_BINDING_IDS, "requiredIdentityBindings");
  const bindingById = new Map(bindings.map((binding) => [binding.id, binding]));
  const expectedSources = {
    repository: "predicate.buildDefinition.externalParameters.workflow.repository",
    commit: "predicate.buildDefinition.resolvedDependencies[].digest.gitCommit",
    workflow: "predicate.buildDefinition.externalParameters.workflow.path plus the same resolved gitCommit",
    run: "predicate.runDetails.metadata.invocationId",
    artifact: "statement.subject[].digest.sha256"
  };
  for (const [id, source] of Object.entries(expectedSources)) {
    if (object(bindingById.get(id), `requiredIdentityBindings.${id}`).attestationSource !== source) fail(`requiredIdentityBindings.${id}.attestationSource must be ${source}`);
  }
  if (object(bindingById.get("workflow"), "requiredIdentityBindings.workflow").expectedPath !== EXPECTED_WORKFLOW_PATH) fail(`requiredIdentityBindings.workflow.expectedPath must be ${EXPECTED_WORKFLOW_PATH}`);
  if (object(bindingById.get("artifact"), "requiredIdentityBindings.artifact").expectedSubjectPath !== EXPECTED_SUBJECT_PATH) fail(`requiredIdentityBindings.artifact.expectedSubjectPath must be ${EXPECTED_SUBJECT_PATH}`);

  const externalVerification = object(contract.externalVerification, "externalVerification");
  if (externalVerification.status !== "NOT_RUN") fail("externalVerification.status must be NOT_RUN");
  if (externalVerification.bundlePath !== null || externalVerification.trustedRootPath !== null || externalVerification.artifactPath !== null) fail("TEMPLATE contract must not claim an attestation bundle, trusted root, or artifact evidence");
  if (externalVerification.releaseReady !== false) fail("TEMPLATE contract must be releaseReady false");
}

async function validateWorkflow(workflowPath) {
  const workflow = await readFile(resolve(workflowPath), "utf8");
  const required = [
    "workflow_dispatch:",
    "contents: read",
    "attestations: write",
    "id-token: write",
    "if: github.ref == format('refs/heads/{0}', github.event.repository.default_branch)",
    `uses: actions/checkout@${CHECKOUT_SHA}`,
    "ref: ${{ github.sha }}",
    "persist-credentials: false",
    `uses: actions/attest@${ATTEST_SHA}`,
    `subject-path: ${EXPECTED_SUBJECT_PATH}`,
    "create-storage-record: false"
  ];
  for (const fragment of required) {
    if (!workflow.includes(fragment)) fail(`workflow must contain ${fragment}`);
  }
  const executableYaml = workflow.replace(/#.*/g, "");
  for (const forbidden of [
    /^\s*workflow_call:/m,
    /^\s*pull_request_target:/m,
    /^\s*workflow_run:/m,
    /^\s*packages:\s*write\s*$/m,
    /^\s*(?:deploy|publish)\w*:/im,
    /^\s*secrets:/m,
    /^\s*environment:/m
  ]) {
    if (forbidden.test(executableYaml)) fail(`workflow must not contain ${forbidden}`);
  }
}

function usage() {
  return "Usage: node scripts/verify-attestation-contract.mjs --contract <path> [--check-template] [--workflow <path>] [--candidate <path>]";
}

async function main() {
  const args = process.argv.slice(2);
  let contractPath;
  let workflowPath;
  let checkTemplate = false;
  let candidatePath;
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--contract") contractPath = args[++index];
    else if (argument === "--workflow") workflowPath = args[++index];
    else if (argument === "--candidate") candidatePath = args[++index];
    else if (argument === "--check-template") checkTemplate = true;
    else fail(`unknown argument ${argument}; ${usage()}`);
  }
  if (!contractPath || typeof contractPath !== "string") fail(`--contract is required; ${usage()}`);
  const contract = object(JSON.parse(await readFile(resolve(contractPath), "utf8")), "contract");
  if (checkTemplate) {
    if (candidatePath) fail("--candidate is not allowed with --check-template");
    validateTemplate(contract);
    if (workflowPath) await validateWorkflow(workflowPath);
    console.log("PASS NOT RUN attestation contract: no local provenance is authenticated or release-ready.");
    return;
  }
  fail(`LOCAL_SELF_AUTHORED_PROVENANCE_REJECTED: ${candidatePath ? `candidate ${candidatePath} ` : ""}local JSON, paths, hashes, repository, commit, workflow, run, and artifact strings cannot authenticate GitHub provenance. Obtain a provider-issued Sigstore bundle and GitHub trusted root, verify them externally/offline, and bind all five identities before a separately authorized verifier may add a release-ready PASS path`);
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
