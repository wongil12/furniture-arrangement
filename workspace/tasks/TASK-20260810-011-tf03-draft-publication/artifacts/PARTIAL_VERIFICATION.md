# TF-03 completion verification after TASK-013 checkpoint

- Date: 2026-08-10
- Status: Ready for Reviewer — dependency-consuming route/injection evidence complete
- Runtime: local Node reports `v22.22.0`; the approved production/test baseline
  remains Node 24. The package-script invocation is therefore recorded below as
  a non-pass; the equivalent installed-binary commands are the local evidence.

## Implemented boundary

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
- `registerTf03Routes` registers the Draft, public Post/Comment/Proposal and
  comparison routes on Fastify using TypeBox schemas. Injection tests cover
  owner command routing, anonymous public reads, schema-safe 400 errors and
  request-ID envelopes. Authentication remains a TASK-012 injected principal
  adapter; no auth middleware was changed here.
- Comment and Proposal services consume the structural TF-04
  `FeedbackCreationQuota` port before their store transaction begins. Injection
  tests prove 429 rate denial and 503 rate-store outage leave Feedback/content/
  idempotency state unchanged.
- `TF03-MAJ-01` remediation serializes a store-scoped command key, resolves
  exact replay or hash conflict before quota, and reserves only a new command
  before its content transaction. Route injection covers Comment replay during
  rate limiting, Proposal replay during quota outage, hash conflicts, fresh-key
  quota failures, and concurrent same-key single-reservation behavior.

## Commands and results

| Command | Result |
|---|---|
| `pnpm --filter @furniture-arrangement/api run typecheck:tf03` | NOT RUN/PASS not claimed — local Node 22 pnpm attempted non-TTY `node_modules` reconciliation and aborted before compilation; no file changed |
| `../../node_modules/.bin/tsc --project src/modules/drafts/tsconfig.tf03-test.json --noEmit` from `apps/api` | PASS — 0 diagnostics |
| `node_modules/.bin/vitest run src/modules/drafts src/modules/posts src/modules/proposals src/modules/comparison` from `apps/api` | PASS — 6 files, 29 tests (includes replay-before-quota and concurrent-reservation Fastify injection coverage) |
| exact `build:tf03` compiler arguments via installed `tsc` | PASS — 19 production sources, 57 JS/map/declaration artifacts |
| TF-03 production coverage verifier equivalent | PASS — 19 sources, 57 artifacts, no test artifact |
| `../../node_modules/.bin/tsc --project src/ops/tsconfig.tf04.json --noEmit` | PASS — 0 diagnostics |
| `vitest run src/db` / `vitest run src/auth src/feedback src/safety src/ops` | PASS — 2 files/9 tests; 6 files/52 tests |
| `git diff --check` | PASS |
| local PostgreSQL dynamic execution | NOT RUN — `docker`, `podman`, `psql`, and `TEST_DATABASE_URL` are absent; this is not a PASS and the required CI consumer must fail closed |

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

The local evidence includes Fastify injection, but does not replace exact live
PostgreSQL 18.4 execution. The required CI consumer remains fail-closed until a
real PostgreSQL 18.4 runtime and URL are supplied.

## Boundary retained

No manifest, lockfile, shared contract/domain, auth/safety/ops source,
migration, docs, CI, Figma, or shared-status file was changed by this
`TF03-MAJ-01` remediation.
