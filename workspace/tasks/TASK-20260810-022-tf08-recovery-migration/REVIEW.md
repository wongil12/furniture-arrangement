# TASK-20260810-022 Review — TF-08 recovery/migration evidence

- Reviewer: Reviewer
- Reviewed: 2026-08-10 (Asia/Seoul)
- Status: Approved
- Decision: Blocker 0 / Major 0 / Minor 0

## Scope reviewed

Only the TASK-022 owned recovery/migration evidence boundary was reviewed:
`infra/production/database/`, `tests/performance/backup-*`,
`scripts/verify-migration-*`, and the task-local handoff/evidence. This is a
deterministic, non-live scaffold review; it does not approve an account,
credential, backup, restore, migration execution, or release.

## Independent verification

- `node v22.22.0`
- `node scripts/verify-migration-recovery.mjs --evidence infra/production/database/recovery-migration-evidence.template.json --check-template` passed and explicitly reports the template remains ineligible as release evidence.
- The normal verifier against that same template exited `1` with the expected
  `TEMPLATE evidence is not executed cloud evidence` refusal.
- `node --test tests/performance/backup-recovery-verifier.test.mjs` passed:
  3 tests, 3 passed, 0 failed.
- Independent local temporary-fixture negatives confirmed rejection of missing
  RTO, exhausted strict pool reserve, API/migration-role collision, invalid
  restore checksum syntax, false rollback-compatibility evidence, and a
  destructive down-migration claim. The verifier also requires a complete local
  source-ledger checksum match before compatibility/rollback can pass.
- `git diff --check -- infra/production/database tests/performance/backup-recovery-verifier.test.mjs scripts/verify-migration-recovery.mjs workspace/tasks/TASK-20260810-022-tf08-recovery-migration` passed.

## Findings

No Blocker, Major, Minor, or Suggestion.

The normal path accepts only `EXECUTED_ISOLATED_NON_LIVE` evidence and requires
isolated synthetic/anonymized data, measured timestamp-derived RPO/RTO, relation
checksums, bounded pool reserve, a distinct migration identity, advisory-lock
acquisition/release, exact migration source-ledger checksums, all compatibility
assertions, and a non-destructive rollback. `TEMPLATE` and
`SYNTHETIC_TEST_ONLY` are rejected in the normal path; the latter has a
separate explicit test-only flag and still reports itself as non-release
evidence.

Static import and call inspection found only local filesystem reads and hashing
in the verifier. The deterministic tests create/remove local temporary fixture
files and invoke the local Node verifier; neither path contains cloud,
database, backup/restore, shell/network, or provider mutation. No executed
provider proof is claimed: actual measured isolated-restore and migration-drill
evidence remains required outside this repository under DEC-015 authorization.

## Approval scope and next action

Under DEC-012, this task is approved for its static, fail-closed evidence
scaffolding only. A coordinating owner must synchronize the task/index/shared
status and keep TF-08 release readiness blocked pending separately authorized
operational inputs and a measured isolated non-live drill.
