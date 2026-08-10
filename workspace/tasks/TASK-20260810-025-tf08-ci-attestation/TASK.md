# TASK-20260810-025: TF-08 authenticated CI attestation integration

- Status: done
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-024
- Blocks: actual TF-08 release-ready evidence
- Files owned by this task: `.github/workflows/release-attestation-*`, `scripts/verify-attestation-*`, this task folder

## Goal

Configure a reviewable authenticated-CI attestation integration boundary without running or publishing it.

## Scope

- GitHub Actions attestation workflow/config and offline verifier contract.
- Immutable repository/commit/workflow/run/artifact identity binding requirements.

## Excluded

- GitHub workflow dispatch, publishing, cloud deployment, secrets, product code, manifests/lockfile, docs, Figma.

## Acceptance criteria

- [x] No local self-authored JSON can satisfy authenticated provenance.
- [x] Workflow is pinned and narrowly permissioned.
- [x] External run remains explicitly NOT RUN until user authorizes/pushes it.

## Completion record

- [x] Add a default-branch-only manual workflow that validates and attests only
  this task's immutable NOT RUN contract artifact. It does not publish a
  release, create deployment state, use secrets, or claim TF-08 execution
  evidence.
- [x] Pin `actions/checkout` and `actions/attest` to full Git commit SHAs and
  grant only `contents: read`, `attestations: write`, and `id-token: write`.
- [x] Add a local contract checker whose normal mode has no authenticated or
  release-ready PASS branch; it categorically rejects arbitrary local
  repository/commit/workflow/run/artifact/provenance strings.
- [x] Record the external/offline verification inputs and all five immutable
  identity bindings without fabricating a bundle, trusted root, run, or result.

## Verification

- `node scripts/verify-attestation-contract.mjs --contract workspace/tasks/TASK-20260810-025-tf08-ci-attestation/artifacts/attestation-contract.template.json --check-template --workflow .github/workflows/release-attestation-authenticated.yml` — PASS; validates the static NOT RUN contract and workflow guard/permissions/pins.
- `node --test workspace/tasks/TASK-20260810-025-tf08-ci-attestation/artifacts/verify-attestation-contract.test.mjs` — PASS (2/2), including an all-fields-complete fabricated local provenance candidate that fails closed.
- Normal verifier mode — expected nonzero (`LOCAL_SELF_AUTHORED_PROVENANCE_REJECTED`); there is no local authenticated-provenance or release-ready PASS path.
- `git diff --check -- .github/workflows/release-attestation-authenticated.yml scripts/verify-attestation-contract.mjs workspace/tasks/TASK-20260810-025-tf08-ci-attestation` — PASS.

## Risks and open questions

- GitHub artifact attestation availability depends on the repository plan and
  visibility. No GitHub dispatch, attestation generation, bundle download, or
  trusted-root download has been authorized or attempted.
- A future authorized verifier must use the provider-issued Sigstore bundle and
  GitHub trusted root, verify the signature, and bind repository, resolved Git
  commit, workflow path at that commit, run invocation, and artifact subject
  digest. A local JSON, file path, or asserted hash remains insufficient.
- Default-branch protection/CODEOWNERS and any resulting GitHub run are
  operational controls to confirm before execution; this task only makes the
  workflow fail closed to a non-default ref.

## Next action

- Reviewer independently confirms the pinned least-privilege workflow and the
  categorical local-provenance rejection. External execution stays NOT RUN
  unless the user authorizes a push and workflow dispatch.
