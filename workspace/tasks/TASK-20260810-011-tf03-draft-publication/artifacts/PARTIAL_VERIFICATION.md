# TF-03 partial verification before dependency checkpoint

- Date: 2026-08-10
- Status: Partial PASS — Fastify route injection is not implemented or claimed
- Runtime: local Node reports `v22.22.0`; the approved production/test baseline
  remains Node 24 and will be rechecked through TASK-013 scripts.

## Implemented dependency-independent boundary

- Draft create/get/complete replacement, validation summary, optimistic
  revision, owner-only 15-minute frozen membership cursor and terminal publish.
- Publish Snapshot header/children, Post, Draft terminal state, idempotency and
  `DRAFT_PUBLISHED` audit in one rollback-capable store transaction.
- Test-only fault injection at 11 internal stages; no request/header/response
  fault field exists.
- Anonymous public Post detail, effective-public counts, Comment/Proposal
  chronological live keyset lists bound to resource/parent/filter, child
  creation services, Proposal exact-set/base/geometry checks, comparison and
  versioned read-only preview projection.
- PostgreSQL statement contract for conditional revision, publish `FOR UPDATE`,
  frozen Draft membership, live tuple keyset/effective visibility, Proposal
  base/exact set and comparison joins; SQLSTATE `40001`/`40P01` gets at most two
  retries and then safe 409/503 mapping.

## Commands and results

| Command | Result |
|---|---|
| `../../node_modules/.bin/tsc --project src/modules/drafts/tsconfig.tf03-test.json --noEmit` from `apps/api` | PASS — 0 diagnostics |
| `./node_modules/.bin/vitest run src/modules/drafts src/modules/posts src/modules/proposals src/modules/comparison` | PASS — 5 files, 25 tests |
| `git diff --check` | PASS |
| local PostgreSQL dynamic execution | NOT RUN — `docker`, `podman`, `psql`, and `TEST_DATABASE_URL` are absent |

The initial `pnpm exec tsc` attempt did not reach compilation because pnpm
tried to reconcile `node_modules` in a non-TTY and aborted. It changed no file.
Direct installed binaries produced the PASS results above.

## Catalog trace in current tests

- `DRAFT-01~17`, `FAULT-01~05` variants and publish replay/race/rollback
- `PREAD-01~12`, including DEC-014 later append and immediate hidden row removal
- `PROP-01~12`, `CMP-01~08`
- TF-03 portions of `VER-02~04`, `VER-07~10`, `AUTH-05/06/08/09`,
  `SAFE-04/17`; TF-02 migration guards remain the inherited evidence for
  Snapshot/Proposal application-role immutability

These are service/adapter tests, not Fastify injection or live PostgreSQL PASS.
They remain partial until TASK-013 returns the dependencies/scripts and TF-03
adds injection-level routes and dependency-consuming verification.

## Boundary retained

No manifest, lockfile, shared contract/domain, auth/safety/ops module,
migration, docs, CI, or Figma file was changed by TASK-011.

