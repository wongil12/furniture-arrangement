# TF-08 recovery/migration deterministic verification

- Recorded: 2026-08-10 (Asia/Seoul)
- Scope: local, deterministic scaffolding only. No cloud account, credential,
  network request, PostgreSQL/Redis connection, backup, restore, migration
  execution, or application/migration-source change was made.

## Evidence boundary

`infra/production/database/recovery-migration-evidence.template.json` has
`evidenceState: TEMPLATE`. It deliberately contains no RPO, RTO, restore
timestamp, source data, backup identifier, endpoint, credential, or completed
migration ledger. It is therefore **not** executed cloud evidence and does not
meet a release gate.

Only the normal verifier can assess an evidence record as release-eligible, and
it accepts `EXECUTED_ISOLATED_NON_LIVE` only. It fails closed when the pool
equation lacks unused DB capacity, RPO/RTO/checksums are absent or disagree with
the timestamps, the restore is not isolated/non-live and synthetic-or-anonymized,
the migration role equals the API role, the lock result is absent, the ledger
does not exactly match local migration source checksums, compatibility is
incomplete, or rollback claims a destructive down migration.

The test-only `SYNTHETIC_TEST_ONLY` state can execute the parser's positive path
only with `--allow-synthetic-test`; normal verification rejects it. It never
represents an actual backup/restore.

## Reproducible commands and result

```sh
node --version
node scripts/verify-migration-recovery.mjs \
  --evidence infra/production/database/recovery-migration-evidence.template.json \
  --check-template
node --test tests/performance/backup-recovery-verifier.test.mjs
git diff --check
```

Result on this workstation: Node `v22.22.0`; template check `PASS`; Node test
runner `3/3 PASS`; `git diff --check` `PASS`.

The workflow audit was also run after the task-local transition. It reports
`task=agent_review index=ready`. This is expected and is **not** recorded as a
pass: the assignment explicitly excludes `workspace/tasks/INDEX.md` and shared
status, so their coordinating owner must perform the global synchronization.

The test matrix proves template rejection by the normal path, normal rejection
of synthetic test-only evidence, test-only positive parsing without release
eligibility, and fail-closed cases for a missing RPO, invalid pool reserve,
identity collision, and checksum drift.

## NOT RUN / release input still required

- Measured AWS (or selected provider) RPO/RTO and backup-retention inputs.
- Actual isolated restore, relation count/checksum comparison, and migration
  execution under a separately provisioned migration identity.
- Actual advisory-lock/ledger, old/new compatibility, and application rollback
  drill evidence.

Those actions require the provider, target, operational approval, and safe
non-production data boundary that this task does not authorize.
