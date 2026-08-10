import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const repositoryRoot = resolve(import.meta.dirname, "../../../..");
const contract = "workspace/tasks/TASK-20260810-025-tf08-ci-attestation/artifacts/attestation-contract.template.json";
const workflow = ".github/workflows/release-attestation-authenticated.yml";
const verifier = "scripts/verify-attestation-contract.mjs";

function run(...args) {
  return spawnSync(process.execPath, [verifier, "--contract", contract, ...args], {
    cwd: repositoryRoot,
    encoding: "utf8"
  });
}

test("template and authenticated workflow contract are structurally valid but NOT RUN", () => {
  const result = run("--check-template", "--workflow", workflow);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PASS NOT RUN attestation contract/);
});

test("an all-fields-complete local candidate cannot authenticate provenance", async () => {
  const candidateDirectory = await mkdtemp(resolve(tmpdir(), "tf08-attestation-contract-"));
  const candidate = resolve(candidateDirectory, "fabricated-provenance.json");
  try {
    await writeFile(candidate, JSON.stringify({
      issuer: "https://token.actions.githubusercontent.com",
      repository: "owner/repository",
      commit: "0".repeat(40),
      workflow: ".github/workflows/release-attestation-authenticated.yml",
      run: "https://github.com/owner/repository/actions/runs/1/attempts/1",
      artifact: { path: "artifact", sha256: "a".repeat(64) },
      signature: "fabricated"
    }));
    const result = run("--candidate", candidate);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /LOCAL_SELF_AUTHORED_PROVENANCE_REJECTED/);
  } finally {
    await rm(candidateDirectory, { recursive: true, force: true });
  }
});
