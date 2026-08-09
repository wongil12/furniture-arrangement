# TF-04 remediation verification

- Date: 2026-08-10 Asia/Seoul
- Runtime: repository Node 24 toolchain
- Scope: `apps/api/src/auth|feedback|safety|ops`, `infra/ops`
- Result: local deterministic verification PASS; exact PostgreSQL 18.4 dynamic consumer NOT RUN and not claimed as PASS

## Reproduction and results

```sh
./node_modules/.bin/tsc --project apps/api/src/ops/tsconfig.tf04.json --noEmit
./node_modules/.bin/tsc --project apps/api/src/ops/tsconfig.build.tf04.json --outDir /private/tmp/furniture-tf04-remediation-build
apps/api/node_modules/.bin/vitest run apps/api/src/auth apps/api/src/feedback apps/api/src/safety apps/api/src/ops
apps/api/node_modules/.bin/vitest run packages/contracts/src/test packages/domain/src/test apps/api/src/db/db-contract.test.ts apps/api/src/db/migration-policy.test.ts
git diff --check
```

- strict TypeScript: PASS, 0 diagnostics.
- production build: PASS, 28 modules / 84 JS-map-declaration artifacts.
- TF-04: PASS, 6 files / 52 tests.
- contracts/domain/DB regression: PASS, 4 files / 37 tests.
- diff whitespace: PASS.
- exact PostgreSQL 18.4 live consumer: **NOT RUN**. Docker/Podman/`psql` is absent. `verifyTf04PostgresConsumer()` fails closed unless `server_version_num=180004`, `current_user=furniture_app`, every required TASK-015 relation exists, and Feedback/Report column UPDATE ACLs are present.

## Reviewer finding resolution evidence

| Finding | Executed evidence |
|---|---|
| TF04-MAJ-01 | Feedback and all safety commands persist mutation + status event/audit + idempotency result through one transaction-store UoW. Memory final-idempotency-insert faults restore every map/event. PostgreSQL runner tests prove one client, `BEGIN`, `SET LOCAL ROLE furniture_app`, ordered writes, `COMMIT`, and fault `ROLLBACK`. Production adapters cover auth, Feedback, withdrawals, takedowns, reports/status, audit, challenge claims, idempotency, and ops reads. Same-key PG commands take a transaction advisory lock before lookup. |
| TF04-MAJ-02 | `authenticate()` always ends with conditional `confirmActive` checking grant version, revoked/rotated, idle and absolute expiry and row count. `rotate()` uses one conditional UPDATE/RETURNING with both expiries. Idle-expired rotation and revoke-during-grant-load tests return 401. |
| TF04-MAJ-03 | Invalid/unknown signature failures map to 403 `CHALLENGE_INVALID`; only `ChallengeProviderUnavailableError` maps to 503. Report-path test proves invalid signature consumes zero quota. |
| TF04-MAJ-04 | Exact tests added for SAFE-08 withdrawal/report race, SAFE-12 Comment 11th and Proposal 6th, SAFE-13 anonymous 4th, SAFE-16 Comment/Proposal store outage, PROXY-16 current+previous UTC aggregate, and OBS-08 analytics/outbox isolation. TASK-011 consumes the separately owned `FeedbackCreationQuota` port; no TASK-011 file changed. |
| TF04-MIN-01 | Regression is synchronized to 4 files / 37 tests and TASK-015 is recorded as Reviewer-approved/done. |

## Atomicity and security observations

- Idempotency records are inserted last inside the domain transaction. A record insert fault leaves no feedback mutation, withdrawal, event, audit, or successful record.
- PostgreSQL replay is serialized per `(scope, operation, key)` and rehydrates only approved safe projections; response bodies, tokens, IPs, notes, and secrets are not stored in idempotency rows.
- Session principal issuance cannot follow a completed revoke/rotate because the final conditional row count must be one.
- Challenge invalidity and provider availability are typed. Missing/invalid challenges never reach quota reservation.
- `FeedbackCreationQuotaAdapter` is the TASK-011 integration boundary. The consumer must call it before opening its DB transaction; this task did not edit the consumer-owned command files.
- Destructive Audit/Report cleanup remains disabled; technical idempotency/challenge/rate marker expiry is unchanged.

## Remaining dynamic gate

TASK-015 is Reviewer-approved/done and its exact schema/role is consumed by the production adapters. The local host cannot execute PostgreSQL 18.4, and TASK-012 does not own CI. Therefore dynamic PG evidence remains **NOT RUN**, never PASS. Reviewer or the CI owner must invoke `verifyTf04PostgresConsumer(pool)` in the existing required PostgreSQL 18.4 job before schema-consuming acceptance is checked.
