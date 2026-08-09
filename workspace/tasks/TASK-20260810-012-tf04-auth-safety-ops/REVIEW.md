# Reviewer report

- Reviewer: Reviewer
- Reviewed at: 2026-08-10
- Verdict: Approved
- Finding count: Blocker 0 / Major 0 / Minor 0 / Suggestion 0

## Re-review result

| Previous finding | Verdict | Independent evidence |
|---|---|---|
| `TF04-MAJ-01` | Resolved for the owned implementation | Production PostgreSQL session, Feedback, safety/idempotency, operations adapters and composition exist. Feedback and safety runners keep mutation, event/audit, and final idempotency insertion in one UoW; fault tests prove rollback, and same-key PostgreSQL lookup takes a transaction advisory lock. |
| `TF04-MAJ-02` | Resolved | Session rotation is one conditional `UPDATE … RETURNING` covering revoked, rotated, idle, and absolute expiry. Authentication ends with `confirmActive` and its row-count predicate, so a revoke/rotate that wins during grant loading returns 401. |
| `TF04-MAJ-03` | Resolved | Unknown/invalid signature failure is fail-closed as `403 CHALLENGE_INVALID`; only `ChallengeProviderUnavailableError` maps to 503. The report-path test verifies invalid challenge consumes no quota. |
| `TF04-MAJ-04` | Resolved in TASK-012 scope | Exact tests cover SAFE-08, SAFE-12, SAFE-13, SAFE-16, PROXY-16, and OBS-08. `FeedbackCreationQuota` is correctly handed to the TASK-011 command owner; no TASK-011 source or its consumer completion is claimed here. |
| `TF04-MIN-01` | Resolved | Regression count is 4 files / 37 tests and TASK-015 is `done`. |

## Verification performed

- `./node_modules/.bin/tsc --project apps/api/src/ops/tsconfig.tf04.json --noEmit` — PASS, 0 diagnostics.
- `./node_modules/.bin/tsc --project apps/api/src/ops/tsconfig.build.tf04.json --outDir <temporary-dir>` — PASS, 28 modules / 84 artifacts.
- `apps/api/node_modules/.bin/vitest run apps/api/src/auth apps/api/src/feedback apps/api/src/safety apps/api/src/ops` — PASS, 6 files / 52 tests.
- `apps/api/node_modules/.bin/vitest run packages/contracts/src/test packages/domain/src/test apps/api/src/db/db-contract.test.ts apps/api/src/db/migration-policy.test.ts` — PASS, 4 files / 37 tests.
- `git diff --check` — PASS.
- TASK-015's approved `0003_tf02b_auth_schema_grants.sql` schema/ACL shape matches the adapters: auth session/OIDC/internal-grant tables and narrow Feedback/Report UPDATE grants are consumed; no migration or shared-contract change was made by TASK-012.

## Required live boundary

The local host has no Docker, Podman, or `psql`; exact PostgreSQL 18.4 execution is therefore **NOT RUN**, not PASS. `verifyTf04PostgresConsumer(pool)` remains fail-closed: it rejects any version other than `180004`, a role other than `furniture_app`, missing required relations, or missing Feedback/Report column UPDATE ACLs. The unchecked schema-consuming live acceptance item remains a required CI-owner action and must not be represented as local acceptance evidence.

## Approval scope and handoff

Under DEC-012, the re-review has no Blocker or Major and TASK-012 is approved/done for its owned source, tests, and handoff artifacts. TASK-011 still owns wiring `FeedbackCreationQuota` before Comment/Proposal database transactions and its own 429/503 no-side-effect consumer tests. TASK-013 remains an independent approval gate; TASK-014 is still blocked by TASK-011 and TASK-013.

Reviewer did not modify product code, migrations, manifests/lockfile, CI, `docs/`, or Figma.
