import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const repositoryRoot = resolve(import.meta.dirname, "../..");
const verifier = join(repositoryRoot, "scripts/verify-release-evidence.mjs");
const template = join(repositoryRoot, "workspace/tasks/TASK-20260810-024-tf08-release-observability/artifacts/release-evidence.template.json");

function verify(...arguments_) {
  return spawnSync(process.execPath, [verifier, ...arguments_], { cwd: repositoryRoot, encoding: "utf8" });
}

async function withManifest(mutator, assertion) {
  const manifest = JSON.parse(await readFile(template, "utf8"));
  await mutator(manifest);
  const directory = await mkdtemp(join(tmpdir(), "tf08-release-evidence-"));
  const path = join(directory, "manifest.json");
  try {
    await writeFile(path, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    await assertion(path);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function addCompletedShape(manifest) {
  manifest.evidenceState = "EXECUTED_ISOLATED_NON_LIVE";
  manifest.releaseTarget = {
    classification: "ISOLATED_NON_LIVE",
    releaseReference: "isolated-release-candidate-test-only",
    verifiedAtUtc: "2026-08-10T00:00:00Z"
  };
  for (const gate of manifest.requiredGates) {
    gate.status = "VERIFIED";
    gate.evidenceReference = `test-only/${gate.id}.json`;
    gate.artifactPath = `workspace/tasks/TASK-20260810-024-tf08-release-observability/artifacts/nonexistent-${gate.id}.json`;
    gate.measuredAtUtc = "2026-08-10T00:00:00Z";
    gate.sha256 = "a".repeat(64);
    gate.provenance = {
      artifactPath: `workspace/tasks/TASK-20260810-024-tf08-release-observability/artifacts/nonexistent-${gate.id}.provenance.json`,
      sha256: "b".repeat(64)
    };
  }
  manifest.loadTest = {
    evidenceState: "EXECUTED_ISOLATED_NON_LIVE",
    target: "isolated-test-target",
    profileVersion: "test-only-v1",
    windowStartedAtUtc: "2026-08-10T00:00:00Z",
    windowEndedAtUtc: "2026-08-10T00:01:00Z",
    results: { requests: 1, errorRate: 0, p95LatencyMs: 1, peakConcurrentUsers: 1 }
  };
  manifest.observability = {
    evidenceState: "EXECUTED_ISOLATED_NON_LIVE",
    checkedAtUtc: "2026-08-10T00:01:00Z",
    alertConfigurationReference: "test-only-alert-config",
    rawIpTelemetryVerification: "DISABLED_VERIFIED",
    requiredInputs: manifest.observability.requiredInputs.map((input) => ({ ...input, owner: "test-only-owner", value: "test-only-input" }))
  };
}

test("the input template is structurally explicit but normal aggregation rejects it", () => {
  const templateCheck = verify("--manifest", template, "--check-template");
  assert.equal(templateCheck.status, 0, templateCheck.stderr);
  const releaseCheck = verify("--manifest", template);
  assert.notEqual(releaseCheck.status, 0);
  assert.match(releaseCheck.stderr, /not release-ready evidence/i);
});

test("a missing mandatory gate fails closed", async () => {
  await withManifest((manifest) => {
    manifest.requiredGates = manifest.requiredGates.filter((gate) => gate.id !== "tf08-load-test");
  }, async (path) => {
    const result = verify("--manifest", path, "--check-template");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /all and only/i);
  });
});

test("a NOT RUN mandatory gate fails closed even when the other release fields are present", async () => {
  await withManifest((manifest) => {
    addCompletedShape(manifest);
    manifest.requiredGates[0].status = "NOT_RUN";
  }, async (path) => {
    const result = verify("--manifest", path);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /is NOT RUN/i);
  });
});

test("a self-attested complete manifest is blocked before it can claim release readiness", async () => {
  await withManifest((manifest) => {
    addCompletedShape(manifest);
  }, async (path) => {
    const result = verify("--manifest", path);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /EXTERNAL_ATTESTATION_VERIFIER_NOT_CONFIGURED/i);
  });
});

test("arbitrary producer, workflow, run, and provenance strings can never produce release-ready PASS", async () => {
  await withManifest((manifest) => {
    addCompletedShape(manifest);
    for (const gate of manifest.requiredGates) {
      gate.provenance = {
        artifactPath: "self-authored/provenance.json",
        sha256: "b".repeat(64),
        producer: {
          kind: "AUTHORIZED_ISOLATED_NON_LIVE_CI",
          workflowReference: "self-authored-workflow",
          runReference: "self-authored-run",
          authorizationReference: "self-authored-authorization"
        }
      };
    }
  }, async (path) => {
    const result = verify("--manifest", path);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /EXTERNAL_ATTESTATION_VERIFIER_NOT_CONFIGURED/i);
  });
});

test("fabricated measurements in a template fail closed", async () => {
  await withManifest((manifest) => {
    manifest.loadTest.results.requests = 1;
  }, async (path) => {
    const result = verify("--manifest", path, "--check-template");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must not claim result values/i);
  });
});
