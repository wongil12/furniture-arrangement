# TASK-20260810-023: TF-08 Redis, secrets, and operations evidence

- Status: ready
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-020
- Blocks: TF-08 release readiness
- Files owned by this task: `infra/production/redis/`, `infra/production/secrets/`, `scripts/verify-redis-*`, `scripts/verify-secret-*`, this task folder

## Goal

Create deterministic, non-live evidence for DEC-015 Redis safety-quota failure boundaries and workload secret rotation.

## Scope

### Included

- Redis restart/failover state-loss fail-closed contract, one-slot/key-tag validation, outage/replay tests.
- Separate API/migration workload identity and current/previous secret rotation/revocation evidence templates.

### Excluded

- Cloud account/secrets, live Redis, application code, manifests/lockfile, CI, docs, Figma.

## Acceptance criteria

- State loss, unavailable store, malformed slot, or failed rotation rejects affected safety commands.
- Templates never contain secret values and distinguish evidence templates from live proof.
- No network, cloud, or database mutation occurs.

## Next action

- Backend Developer implements static contracts and deterministic verifiers.
