# Handoff: TF-08 recovery/migration evidence

- From: Backend Developer
- To: Reviewer
- Date: 2026-08-10
- Status: Ready for review

## Goal

Supply deterministic, non-live recovery and migration evidence scaffolding for
DEC-015 without representing a template or unit fixture as an executed cloud
restore.

## Inputs and decisions

- [DEC-015](../../shared/DECISIONS.md) requires bounded PostgreSQL pool
  reserve, isolated PITR restore with measured RPO/RTO, and a separate migration
  identity with advisory-lock/checksum, compatibility, and rollback evidence.
- TASK-020 Backend feasibility says exact provider RPO/RTO, retention, and
  isolated restore proof remain operational inputs, not assumptions.

## Changed artifacts

- `infra/production/database/recovery-migration-evidence.template.json` and
  `README.md`: explicitly non-executed input and operation boundary.
- `scripts/verify-migration-recovery.mjs`: read-only fail-closed JSON/source
  ledger verifier; it has no cloud/database/network/shell integration.
- `tests/performance/backup-recovery-verifier.test.mjs`: 3 deterministic tests
  for template/release separation and rejection boundaries.
- `artifacts/VERIFICATION.md`: reproducible result and NOT RUN record.

## Verification

- Template structural check: PASS.
- Node test runner: 3/3 PASS, including missing RPO, invalid reserve, role
  collision, and checksum drift rejections.
- `git diff --check`: PASS.

## Known constraints and open questions

- No cloud account, secret, backup, restore, migration execution, provider API,
  database connection, application/migration source, manifest/lock, CI, docs,
  or Figma change was made.
- Actual executed evidence needs a securely stored
  `EXECUTED_ISOLATED_NON_LIVE` record with measured values. A repository
  template and `SYNTHETIC_TEST_ONLY` unit fixture cannot pass the normal path.
- Per task assignment, `workspace/tasks/INDEX.md` and shared status were not
  edited; the task-local `agent_review` status intentionally awaits the
  coordinating owner for any global synchronization.

## Acceptance criteria

- Pool reserve is an exact strict inequality and invalid/mismatched inputs fail
  closed: complete.
- Missing measured RPO/RTO and non-isolated evidence fail closed: complete.
- Template, test fixture, and executed evidence remain distinguishable:
  complete.
- No live cloud mutation is attempted: complete by implementation boundary and
  deterministic test evidence.

## Next action

Reviewer independently verifies scope, deterministic checks, and the NOT RUN
boundary; do not claim release readiness until a separately authorized,
measured isolated restore drill exists.
