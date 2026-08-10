# TASK-20260810-025 Review — TF-08 authenticated CI attestation integration

- Reviewer: Reviewer
- Reviewed: 2026-08-10 (Asia/Seoul)
- Status: Approved — non-live authenticated-attestation integration boundary only
- Scope: task-local contract/template/tests plus
  `.github/workflows/release-attestation-authenticated.yml` and
  `scripts/verify-attestation-contract.mjs`.

## Final counts

- Blocker: 0
- Major: 0
- Minor: 0
- Suggestion: 0

## Independent verification

- Exact task audit passed: `OK TASK-20260810-025-tf08-ci-attestation
  status=agent_review`.
- The template/workflow command passed and explicitly reported `PASS NOT RUN`.
  Static inspection additionally confirmed exactly two action invocations, each
  pinned to a 40-hex full commit SHA; exactly `contents: read`,
  `attestations: write`, and `id-token: write`; the default-branch guard;
  checkout at `${{ github.sha }}` with `persist-credentials: false`; and no
  executable publish, deployment, secret, or environment path.
- `node --test
  workspace/tasks/TASK-20260810-025-tf08-ci-attestation/artifacts/verify-attestation-contract.test.mjs`
  passed 2/2. Its complete fabricated issuer/repository/commit/workflow/run/
  artifact/signature candidate failed closed with
  `LOCAL_SELF_AUTHORED_PROVENANCE_REJECTED`.
- The verifier's normal mode independently exited nonzero with
  `LOCAL_SELF_AUTHORED_PROVENANCE_REJECTED`; it has no authenticated-provenance
  or release-ready local PASS path. Scoped `git diff --check` reported no
  whitespace errors.
- The contract requires all five immutable identity bindings—repository,
  resolved commit, workflow path at that same commit, invocation/run, and
  artifact subject SHA-256—from an externally verified statement. It remains
  `TEMPLATE_NOT_RUN`, with null bundle/trusted-root/artifact paths and
  `releaseReady: false`.

## Approval boundary

TASK-024's review and resolution correctly identify that repository JSON and
locally asserted provenance cannot authenticate a CI run. This task supplies
only a narrowly permissioned future GitHub attestation workflow for the fixed
contract artifact; it neither ran nor published it.

Under DEC-012, Blocker 0 / Major 0 approves this non-live integration boundary.
The exact external Sigstore bundle and GitHub trusted-root acquisition,
cryptographic verification, five-binding match, GitHub workflow dispatch, and
any release, publish, deployment, secret use, or release-ready result remain
**NOT RUN** and require separate authorization.
