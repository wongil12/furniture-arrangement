# TF-02-B review resolution

- Date: 2026-08-10
- Owner: Backend Developer
- Finding: `TF02B-MAJ-01`
- Status: Resolved for Reviewer re-review

## Required executable correction

The exact PostgreSQL contract executable now enforces this order:

1. discover exactly migrations `0001,0002,0003`;
2. apply only baseline `0001/0002` and verify their ledger result;
3. seed one existing `user_principals` row while
   `internal_role_grants` is still absent;
4. apply the full catalog and verify only `0003` is newly applied;
5. assert the existing principal was backfilled exactly once with role `USER`
   and grant version `0`;
6. create a post-0003 principal and, as `furniture_app`, bootstrap its fixed
   default grant through the `user_id`-only INSERT privilege;
7. reject duplicate bootstrap, duplicate/unsupported roles, role/version
   selection, grant UPDATE, and every previously covered over-broad privilege;
8. run the full migration catalog again and require zero applied migrations.

The fixture also checks the 0003 precondition at runtime: exactly one principal
exists and `to_regclass('public.internal_role_grants')` is null before applying
the remediation.

## Static tracking

The static DB contract now reads the executable source and asserts the ordered
baseline → existing principal → precondition → 0003 → backfill → app bootstrap
→ full replay markers. It also continues to match the actual 0003 backfill DML.

## Verification

- `CI=true pnpm --filter @furniture-arrangement/api typecheck:db-contract` — PASS
- `CI=true pnpm --filter @furniture-arrangement/api test:db-contract` — PASS,
  2 files / 9 tests
- migration SHA-256 remains
  `6379554fff13c2f8b8858c6a1c6fd5e48ae2c16c8b6ce328744f7336886c44ce`
- `git diff --check` — PASS
- local PostgreSQL — NOT RUN because Docker, Podman and `psql` are absent; this
  is not reported as PASS

The exact digest-pinned PostgreSQL 18.4 image resolver, required CI job and
terminal fail-closed gate are unchanged. No CI, manifest/lockfile, service
source, shared contract/domain, `docs/`, or Figma file was changed.
