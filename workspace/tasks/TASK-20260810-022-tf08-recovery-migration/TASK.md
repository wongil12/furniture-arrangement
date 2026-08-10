# TASK-20260810-022: TF-08 data recovery and migration evidence

- Status: ready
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

## Next action

- Backend Developer implements deterministic recovery/migration evidence scaffolding for Reviewer review.
