# TASK-20260810-022: TF-08 data recovery and migration evidence

- Status: done
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-020
- Blocks: TF-08 release readiness
- Files owned by this task: `infra/production/database/`, `tests/performance/backup-*`, `scripts/verify-migration-*`, this task folder

## Goal

Create non-live, reproducible data recovery and migration evidence templates for DEC-015.

## Scope

### Included

- Bounded pool/reserve equation checks, PITR/isolated restore evidence scripts.
- Dedicated migration identity, advisory lock/checksum, compatibility and rollback evidence templates.

### Excluded

- AWS account resources, credentials, actual backups/restores, application/migration source, manifests/lockfile, CI, docs, Figma.

## Acceptance criteria

- Verification fails closed on missing measured RPO/RTO or invalid pool reserve.
- Artifacts distinguish templates from executed cloud evidence.
- No live cloud mutation is attempted.

## Completion record

- [x] Add a read-only verifier for the bounded API-pool/admin/migration reserve equation.
- [x] Add an explicitly non-executed evidence template that is rejected by normal verification.
- [x] Require measured isolated-restore RPO/RTO, relation checksums, a distinct migration identity, advisory-lock result, source-ledger checksums, compatibility, and rollback evidence before a normal verification can pass.
- [x] Add deterministic synthetic-only verifier tests; no cloud, database, backup, restore, shell, or network call is made.

## Verification

- `node scripts/verify-migration-recovery.mjs --evidence infra/production/database/recovery-migration-evidence.template.json --check-template` — PASS; normal verification rejects this template by design.
- `node --test tests/performance/backup-recovery-verifier.test.mjs` — PASS (3/3); includes fail-closed missing-RPO, pool, identity, and checksum cases.
- `git diff --check` — PASS.
- See `artifacts/VERIFICATION.md` for commands, exact local runtime, and NOT RUN boundary.

## Next action

- Reviewer independently evaluates the deterministic evidence boundary. Actual provider restore/migration evidence remains blocked pending operational inputs and authorization.
