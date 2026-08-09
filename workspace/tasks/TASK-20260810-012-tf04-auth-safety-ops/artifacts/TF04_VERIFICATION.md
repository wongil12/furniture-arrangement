# TF-04 verification

- Date: 2026-08-10 Asia/Seoul
- Runtime: repository Node 24 toolchain
- Scope: `apps/api/src/auth|feedback|safety|ops`, `infra/ops`
- Result: module implementation complete; PostgreSQL live consumer gate waits on TASK-015 Reviewer approval

## Reproduction

```sh
./node_modules/.bin/tsc --project apps/api/src/ops/tsconfig.tf04.json --noEmit
./node_modules/.bin/tsc --project apps/api/src/ops/tsconfig.build.tf04.json --outDir <temporary-directory>
node node_modules/.pnpm/vitest@4.1.10_*/node_modules/vitest/vitest.mjs run apps/api/src/auth apps/api/src/feedback apps/api/src/safety apps/api/src/ops
node node_modules/.pnpm/vitest@4.1.10_*/node_modules/vitest/vitest.mjs run packages/contracts/src/test packages/domain/src/test apps/api/src/db/db-contract.test.ts apps/api/src/db/migration-policy.test.ts
```

Recorded results:

- TF-04 strict TypeScript: PASS, 0 diagnostics.
- TF-04 production-source build: PASS, 24 source modules / 72 JS-map-declaration artifacts in an isolated temporary directory; test files excluded and temporary output removed.
- TF-04 Vitest: PASS, 5 files / 41 tests.
- shared contract/domain and DB static regression: PASS, 4 files / 36 tests.
- PostgreSQL 18.4 live schema-consuming test: NOT RUN locally; TASK-015 approval gate.

The direct Vitest entry is temporary because TASK-012 cannot modify package
scripts. The exact script handoff is in `DEPENDENCY_REQUEST.md`.

## Contract coverage

| Catalog | Evidence |
|---|---|
| AUTH-01~12 | idle/absolute session, hashes, cookie flags, CSRF lifecycle, outage isolation, rotation/logout/revoke, PKCE/state/nonce/returnTo, internal grants, ownership/effective-public/parent nesting, ops role-before-lookup, mass assignment, no direct Snapshot route |
| FDBK-01~18 | immutable OPEN/revision-0 header, all status transitions, no-op, stale-before-same, exact replay/conflict, 20-way race serialization, 404/403 selection, safe DTO/counts, event fault rollback; subtype DB guards remain covered by TF-02 regression |
| IDEM-01~10 | printable key boundary, scope/operation separation, exact replay, changed hash 409, no repeat side effects, 24h fake clock, rollback, 20-request single execution, minimal result record, hostile accessor/dangerous-key/symbol/prototype/sparse-array rejection |
| SAFE-01~32 | author-only withdrawal, normalized restricted notes, independent takedown facts, hidden parent propagation, audit/cache faults, authenticated/anonymous report quota and creation, OPEN revision 0, claim/release/dismiss/action transitions, assignee secrecy, terminal/stale/replay/target-linked audit, rollback |
| PROXY-01~21 | untrusted spoof ignore, right-to-left trusted chain, fail-closed malformed/config, IPv4-mapped normalization, HKDF daily marker/current+previous, exact issuer+jti scope, replay before expiry/single-use, different issuer separation, 24h claim, HMAC/rate dependency isolation, raw IP/token/jti absence |
| OBS-01~08 | opaque request ID, stable safe envelope/Retry-After, allowlisted telemetry, accessor-safe redaction, high-severity signal catalog, role-gated restricted reads, fault isolation and no-store errors |
| OQ-05 / SAFE-19 | `auditReportCleanupEnabled:false`, `retentionPolicyVersion:null`; no Audit/Report delete job/flag/schedule; technical marker TTL only |

## Security and fault observations

- Session and CSRF raw values are returned only as cookies/credentials; stored
  records contain SHA-256 hashes. Grant version drift revokes the old session.
- Public GET with no cookie bypasses a failed session store. A presented or
  required session uses safe 503 on store/grant outage rather than false 401.
- Anonymous report request hash contains verified scope and normalized non-token
  body. Raw challenge token/jti and raw client IP are absent from persistence,
  audit, response and telemetry evidence.
- Idempotent replay runs before quota and challenge expiry/single-use checks.
  A new key for an already claimed jti returns `CHALLENGE_ALREADY_USED` without a
  second report/audit.
- Rate-store failure isolates rate-limited creation commands; HMAC rotation
  failure isolates anonymous report. Audit/status-event faults roll back the
  tested DB command state and leave no idempotent success.
- Cache purge failure does not restore public visibility and emits a separate
  high-severity safe audit attempt. DB visibility remains authoritative.

## Residual gate and integration impact

The service layer exposes transaction/idempotency/rate/challenge/cache ports and
deterministic fault adapters. TASK-011/014 must consume the shared predicates and
cookie/error semantics instead of duplicating authorization. Final database
composition must keep the approved lock order and put domain mutation,
event/audit and idempotency result in one PostgreSQL transaction.

TASK-015 Reviewer approval plus required live PostgreSQL evidence is mandatory
before this task can claim schema-consuming acceptance or advance to Reviewer.
