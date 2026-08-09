# TF-02-B migration and role-grant verification

- Date: 2026-08-10
- Owner: Backend Developer
- Migration: `0003_tf02b_auth_schema_grants.sql`
- SHA-256: `6379554fff13c2f8b8858c6a1c6fd5e48ae2c16c8b6ce328744f7336886c44ce`

## Implemented contract

- `auth_sessions` persists opaque internal IDs, SHA-256 session/CSRF hashes,
  user/grant version, idle/absolute expiry and revocation/rotation timestamps.
  Hash, safe-integer version, expiry-order and active-session indexes are
  enforced by PostgreSQL.
- `oidc_login_transactions` persists SHA-256 state/nonce, the bounded PKCE
  verifier, issuer, redirect URI, same-origin relative `return_to`, expiry and
  one-time `consumed_at`. Hash/PKCE/return path/time constraints and the
  unconsumed expiry index are present.
- `internal_role_grants` permits one row per principal, safe-integer grant
  versions and a non-empty, duplicate-free subset of `USER`, `MODERATOR`, and
  `AUDITOR` only.
- Existing principals are backfilled with `USER`/version 0. `furniture_app` can
  read grants and insert `user_id` only, which materializes the same default for
  a new principal; it cannot choose roles/version or update/delete grants. It
  can execute only the immutable role-array CHECK predicate needed by that
  insert and receives only the auth INSERT/UPDATE columns used by the approved
  stores.
- Feedback UPDATE is restricted to reception status/revision/change metadata.
  Report UPDATE is restricted to status/revision/assignee/change timestamp and
  linked takedown audit. Content identity, author/target, reason/details and
  restricted audit fields remain outside UPDATE/SELECT grants.

## Verification results

| Check | Result | Evidence |
|---|---|---|
| DB contract TypeScript | PASS | `CI=true pnpm --filter @furniture-arrangement/api typecheck:db-contract` |
| Static DB/migration suite | PASS — 2 files, 9 tests | `CI=true pnpm --filter @furniture-arrangement/api test:db-contract` |
| DDL order/checksum policy | PASS | discovered `0001`, `0002`, `0003`; all transactional with SHA-256 validation |
| Exact PostgreSQL image | PASS (static) | unchanged `postgres:18.4-bookworm@sha256:882236b897e39051d2368c5ccc6cda944904723506b2dfc97f2a8f5bc9afa382` |
| Patch whitespace | PASS | `git diff --check` |
| PostgreSQL forward/replay and live ACL checks | NOT RUN locally | host has no Docker, Podman or `psql`; absence is not reported as PASS |

The unchanged required CI executable discovers exactly `0001`~`0003`, applies
`0001/0002`, seeds an existing principal while the grant table is absent,
applies only `0003`, verifies exact USER/version-0 backfill, performs a new
principal app bootstrap, and finally asserts a full replay applies zero
migrations. It rejects duplicate bootstrap, raw/non-hash values, duplicate or
unsupported roles, cross-origin `return_to`, OIDC replay and forbidden
column/table privileges while performing the permitted session/OIDC/Feedback/
Report writes on the exact digest-pinned PostgreSQL 18.4 image.

## Rollback and compatibility review

The migration is additive and transactional. There is no destructive down
migration: application rollback leaves the new tables and narrow grants in
place, preserving immutable Snapshot/audit/event data and the unresolved OQ-05
cleanup-disabled boundary. Removal or broader privilege changes require a
later reviewed contract migration after dependent versions drain.

## Consumer impact

TASK-012 can bind its existing `PostgresSessionStore` and
`PostgresOidcTransactionStore` field names directly to these tables and load
the internal grant row by `user_id`. Its schema-consuming PostgreSQL acceptance
remains gated on TASK-015 Reviewer Blocker/Major 0 and the required live CI run.
No API/domain meaning, service source, manifest/lockfile, CI, `docs/`, or Figma
artifact changed.
