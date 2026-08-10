# TASK-20260810-023: TF-08 Redis, secrets, and operations evidence

- Status: done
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

## Completion record

- [x] Add a non-live Redis contract and static fixtures for unavailable,
  state-loss, restart/failover-unverified, malformed/cross-slot-key, healthy,
  and stored idempotency-replay paths.
- [x] Require one hash-tagged reservation key, a 503 safety fence for new
  Comment/Proposal/Report commands, and a no-second-reservation replay path.
- [x] Add separate API, migration, and CI workload identities with
  current/previous overlap, verified rollout, old-material revocation, and
  anonymous-report critical-rotation failure fencing.
- [x] Add read-only deterministic verifiers and explicitly unexecuted evidence
  templates containing no secret values or provider identifiers.

## Verification

- `node scripts/verify-redis-safety.mjs` — PASS (11 static fixtures).
- `node scripts/verify-secret-rotation.mjs` — PASS (7 static fixtures).
- `git diff --check` — PASS.
- See `artifacts/VERIFICATION.md` for input hashes, exact runtime, and the
  non-live/release boundaries.

## Next action

- Reviewer independently verifies the safety fences, slot/replay boundary,
  workload-identity separation, and no-secret-value template boundary. No
  provider integration or live operation is authorized by this submission.
