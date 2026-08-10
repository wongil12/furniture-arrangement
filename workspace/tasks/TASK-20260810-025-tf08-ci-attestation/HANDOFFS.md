# Handoff: TASK-20260810-025 authenticated CI attestation integration

- From: Backend Developer
- To: Reviewer
- Date: 2026-08-10 (Asia/Seoul)
- Status: Ready for review

## Goal

Prepare a reviewable GitHub-authenticated artifact-attestation boundary that
cannot turn checked-in or local self-authored provenance into a release-ready
result.

## Inputs and decisions

- TASK-024 `REVIEW.md` and `artifacts/REVIEW_RESOLUTION.md`: an offline record
  cannot authenticate issuer/signature or immutable CI provenance.
- DEC-012: Reviewer is the sole final approval gate.
- DEC-015: no account, secret, vendor, or live deployment authority is implied.

## Changed artifacts

- `.github/workflows/release-attestation-authenticated.yml`: manual,
  default-branch-only GitHub workflow. It checks out `${{ github.sha }}` without
  retained credentials, validates the NOT RUN contract, then attests only that
  contract artifact with SHA-pinned first-party actions.
- `scripts/verify-attestation-contract.mjs`: template validator and categorical
  local-provenance rejection path. Normal mode never returns authenticated or
  release-ready PASS.
- `artifacts/attestation-contract.template.json`: declared external Sigstore
  bundle/trusted-root requirement and repository, commit, workflow, run, and
  artifact identity binding sources.
- `artifacts/verify-attestation-contract.test.mjs` and `VERIFICATION.md`:
  deterministic regression and execution boundary.

## Verification

- Template + workflow structural check: PASS.
- Node regression suite: 2/2 PASS; a fabricated issuer/repository/commit/
  workflow/run/artifact/signature JSON fails nonzero with
  `LOCAL_SELF_AUTHORED_PROVENANCE_REJECTED`.
- Scoped `git diff --check`: PASS.
- Pre-change exact task audit: PASS at `ready`. The task is now
  `agent_review`; `workspace/tasks/INDEX.md` and shared status are outside this
  task's assigned ownership, so the coordinator must synchronize their state
  before a post-handoff repository audit can pass.

## Known constraints and open questions

- **NOT RUN:** no workflow dispatch, push, GitHub attestation creation, bundle
  download, trusted-root download, publishing, deployment, secret use, or
  provider/network mutation occurred.
- This workflow attests the integration-contract file only, not a release,
  binary, deployment, or the unexecuted TF-08 operational gates.
- An authorized future verifier must cryptographically verify the
  provider-issued bundle against a current GitHub trusted root and match all
  five identities. GitHub plan/visibility support and default-branch protection
  need operational confirmation before execution.

## Acceptance criteria

Reviewer confirms full-SHA action pins, exactly the three required permissions,
default-branch guard, no publish/deploy/secret path, and no normal local PASS
branch. Any Blocker/Major returns the task to `changes_requested`; otherwise
record approval under DEC-012.

## Next action

Reviewer performs independent static review. Do not dispatch or execute the
workflow without separate user authorization.
