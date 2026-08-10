# TF-08 authenticated CI attestation contract verification

- Recorded: 2026-08-10 (Asia/Seoul)
- Scope: deterministic local contract and workflow inspection only. No GitHub
  workflow dispatch, commit push, attestation generation, attestation/bundle
  download, trusted-root retrieval, secret access, publish, deployment, or
  provider/network mutation was attempted.

## Contract boundary

`attestation-contract.template.json` is `TEMPLATE_NOT_RUN`. It records no
attestation bundle, trusted root, attested artifact result, or release-ready
status. Its five mandatory bindings are deliberately sourced from an externally
verified GitHub/Sigstore statement, not from the JSON itself:

| Binding | Required authenticated source |
| --- | --- |
| Repository | SLSA predicate workflow repository |
| Commit | resolved dependency `gitCommit` |
| Workflow | workflow path plus that same resolved commit |
| Run | invocation URL/attempt metadata |
| Artifact | statement subject SHA-256 matched to the presented file |

The normal verifier always fails with
`LOCAL_SELF_AUTHORED_PROVENANCE_REJECTED`. It intentionally cannot treat a
local issuer, signature, repository, commit, workflow, run, artifact path, or
digest string as provenance. Therefore this task has no release-ready local
PASS path.

## Workflow boundary

The workflow has only the `workflow_dispatch` trigger and additionally skips
unless the run is on the repository default branch. It checks out the exact
`github.sha` with credentials disabled, grants only `contents: read`,
`attestations: write`, and `id-token: write`, and invokes full-SHA-pinned
`actions/checkout` and `actions/attest`. The attestation subject is only this
task's reviewed contract JSON; storage-record creation is disabled. There is no
publish, package, deployment, environment, secret, or reusable/untrusted
trigger path.

## Reproducible commands and results

```sh
node scripts/verify-attestation-contract.mjs \
  --contract workspace/tasks/TASK-20260810-025-tf08-ci-attestation/artifacts/attestation-contract.template.json \
  --check-template \
  --workflow .github/workflows/release-attestation-authenticated.yml
node --test workspace/tasks/TASK-20260810-025-tf08-ci-attestation/artifacts/verify-attestation-contract.test.mjs
node scripts/verify-attestation-contract.mjs \
  --contract workspace/tasks/TASK-20260810-025-tf08-ci-attestation/artifacts/attestation-contract.template.json
git diff --check -- .github/workflows/release-attestation-authenticated.yml \
  scripts/verify-attestation-contract.mjs \
  workspace/tasks/TASK-20260810-025-tf08-ci-attestation
```

Result on this workstation: Node `v22.22.0`; the template/workflow check
passed, the Node suite passed `2/2`, the normal command exited nonzero with
`LOCAL_SELF_AUTHORED_PROVENANCE_REJECTED`, and scoped diff checking passed.
Node 22 is local deterministic evidence only and does not stand in for the
repository's Node 24 runtime gate.

## Required before any future execution/verification

1. User authorization to push and dispatch the reviewed default-branch
   workflow, plus confirmation of GitHub artifact-attestation plan/visibility
   support and default-branch/CODEOWNERS protection.
2. Provider-issued attestation bundle for the exact subject and a current
   GitHub trusted-root file, acquired externally as documented by GitHub.
3. A separately authorized verifier that cryptographically verifies the bundle
   and matches all five bindings above. It must reject a repository mismatch,
   any non-identical resolved commit or workflow path, run/invocation mismatch,
   or artifact digest mismatch.

Until then, all external attestation evidence remains **NOT RUN** and this
contract cannot approve release readiness.
