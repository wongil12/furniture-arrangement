# Handoffs

## 2026-08-10: Planner → Backend Developer / Reviewer

- Status: Ready for review
- Inputs: approved implementation map TF-03, TASK-007/009 approved handoffs, TASK-010 catalog gate
- Changed artifacts: TASK-011 planning skeleton만 생성했다.
- Verification: TF-03 module directories를 TASK-012 auth/safety directories와 분리했고 manifest/lockfile/script는 TASK-013 single writer로 제외했다.
- Known constraints: TASK-010 승인 전 public/fault catalog를 추정하지 않는다. Contract/migration/auth middleware change는 scope 밖이며 발견 즉시 Planner에 반환한다.
- Completion condition: Backend evidence와 TASK-013 checkpoint handoff를 Reviewer가 Blocker/Major 0으로 승인한다.
- Next action: TASK-010 approval → Backend TF-03 implementation; dependency request ready 시 TASK-013에 handoff.

## 2026-08-10: Reviewer TASK-010 gate → Backend Developer

- Status: Ready
- Inputs: TASK-010 Approved/Done, `PREAD-01~12`, `FAULT-01~05`, DEC-014 Accepted live keyset
- Changed artifacts: TASK-011 status와 handoff만 start-ready로 동기화했다. 제품 코드·`docs/`·manifest/lockfile는 변경하지 않았다.
- Verification: TASK-010 Blocker 0 / Major 0; catalog 17/unique 17/overlap 0/placeholder 0/mapped 17; PREAD-12 correction과 fault-only boundary 승인.
- Known constraints: shared contracts/domain/migration/auth middleware와 manifests는 TASK-011 소유가 아니다. dependency request는 TASK-013 single writer에게 전달한다.
- Completion condition: 기존 TASK-011 acceptance criteria와 Reviewer gate 충족.
- Next action: Backend Developer가 `in_progress`로 전환해 TF-03 implementation을 시작할 수 있다.

## 2026-08-10: Backend Developer → TASK-013 dependency checkpoint

- From: Backend Developer / TASK-011
- To: Backend single writer / TASK-013
- Status: Dependency checkpoint required
- Related requirements/decisions: approved `TECHNICAL_FOUNDATION.md` Fastify+TypeBox boundary, TF-03 implementation map, DEC-011/013, TASK-010 approved catalog and DEC-014
- Changed files: TASK-011 owned modules and tests, `artifacts/DEPENDENCY_REQUEST.md`, `artifacts/PARTIAL_VERIFICATION.md`, TASK/HANDOFF only. Manifest/lock/shared contracts/domain/auth/safety/migration/docs/CI/Figma unchanged.
- Verification: dependency-independent TypeScript PASS(0 diagnostics); Vitest PASS(5 files/25 tests); `git diff --check` PASS. PostgreSQL dynamic is NOT RUN because no local runtime/URL exists. Exact catalog trace and partial/non-PASS boundary are in `PARTIAL_VERIFICATION.md`.
- Exact request: `apps/api` dependencies `fastify@5.11.3`, `@fastify/type-provider-typebox@5.2.0`; scripts `typecheck:tf03` and `test:tf03`. No other dependency requested.
- Known constraints: service/SQL tests are partial evidence only. Fastify route registration/injection and package-script evidence are not implemented or claimed before TASK-013 handoff. TASK-011 remains `in_progress`.
- Completion condition: TASK-013 returns frozen install/workspace/script evidence with exact versions; TASK-011 then implements route injection, reruns all verification, and moves to `agent_review`.
- Next action: TASK-013 single writer checkpoint; then Backend Developer resumes TASK-011.

## 2026-08-10: Backend Developer → Reviewer

- Status: Ready for review
- Related requirements/decisions: TASK-010 approved `PREAD-01~12`/`FAULT-01~05`, DEC-014 live keyset continuation, TASK-012 `TASK011_QUOTA_HANDOFF.md`, TASK-013 approved checkpoint.
- Changed files: TF-03 module-owned `drafts/index.ts`, `posts/service.ts`, `proposals/service.ts`, and colocated `drafts/routes.test.ts`; TASK-011 TASK/HANDOFF/verification evidence only.
- Implementation: Fastify 5 + TypeBox route registration is injectable and covers Draft command/list/read/publish, public Post/Comment/Proposal list/detail/create, and comparison read. The caller injects the TASK-012 principal result. Comment/Proposal call the TF-04 `FeedbackCreationQuota` shape before opening their content transaction.
- Verification: TF-03 strict typecheck 0 diagnostics; Vitest 6 files/28 tests; exact TF-03 compiler args 19 sources/57 artifacts; source/output coverage pass; TF-04 typecheck 0; DB 2 files/9 tests; TF-04 6 files/52 tests; diff check PASS. Package-script pnpm invocation aborted before compilation under local Node 22/non-TTY reconciliation and is explicitly not a PASS.
- Known constraints: exact live PostgreSQL 18.4 remains `NOT RUN` because `docker`, `podman`, `psql`, and `TEST_DATABASE_URL` are absent. Required CI must execute the existing PostgreSQL consumer fail-closed; do not infer a dynamic PASS from memory/injection tests.
- Completion condition: Reviewer confirms Blocker 0/Major 0 across the owned route/quota consumer diff and accepts the correctly bounded `NOT RUN` PostgreSQL evidence.
- Next action: Reviewer independent review; TASK-014 remains blocked until TASK-011 approval.

## 2026-08-10: Reviewer → Backend Developer

- Status: Changes requested
- Related requirements/decisions: `API_CONTRACT.md` 1.4 idempotency order, TASK-012 `TASK011_QUOTA_HANDOFF.md`, TASK-010 approved catalog, DEC-012/014.
- Changed files: Reviewer updated TASK-011 review/task/handoff and shared task status only; no product source, manifest/lock, migration, CI, `docs`, or Figma change.
- Verification: direct strict TF-03 typecheck PASS (0 diagnostics); direct Vitest PASS (6 files/28 tests); exact TF-03 compile PASS (19 sources/57 artifacts); coverage verifier also confirms inherited TF-04 28 sources/84 artifacts; diff check PASS. Compiled reproduction proves first Comment 201 followed by same-key/hash replay during quota outage returns 503 and calls reserve twice.
- Finding: `TF03-MAJ-01` — both Comment and Proposal reserve quota before `replayOrConflict`, contrary to the existing-key replay-before-quota contract. The existing route test covers only new-key 429/503 no-side-effect cases and does not cover successful replay/no-second-reserve.
- Known constraints: local Node 22 means package-script baseline is NOT RUN/PASS not claimed; direct binaries do not substitute for Node 24 pnpm evidence. Docker/Podman/`psql` absent and `TEST_DATABASE_URL` unset, so exact PostgreSQL 18.4 is NOT RUN and CI remains fail-closed.
- Completion condition: same-key/hash successful Comment and Proposal replays return the original result without a second quota reservation, including when quota is now rate-limited/unavailable; different hash remains 409; only a new key reserves before content transaction; add route/injection assertions and re-run scoped verification.
- Next action: Backend Developer remediates only TASK-011 owned modules/tests and returns `agent_review`; TASK-014 stays blocked.

## 2026-08-10: Backend Developer → Reviewer

- Status: Ready for review
- Related requirements/decisions: `TF03-MAJ-01`, approved API idempotency order, TASK-012 `FeedbackCreationQuota` handoff, DEC-012/014.
- Changed files: TASK-011-owned `drafts/command.ts`, `posts/service.ts`, `proposals/service.ts`, and `drafts/routes.test.ts`; `artifacts/REVIEW_RESOLUTION.md`, task status/handoff only. No manifest/lockfile, TASK-012, shared contracts/domain, migration, `docs`, CI, Figma, or shared-status file was changed in this remediation.
- Verification: direct strict TF-03 typecheck PASS (0 diagnostics); direct Vitest PASS (6 files/29 tests); exact TF-03 compile/coverage PASS (19 sources/57 artifacts; inherited TF-04 28/84); `git diff --check` PASS. Route injection proves Comment replay during quota RATE and Proposal replay during quota OUTAGE return the first result without a second reserve; hash mismatches are 409; new keys alone call quota; held concurrent same-key Comment requests reserve once.
- Known constraints: normal pnpm package scripts are NOT RUN/PASS not claimed on local Node 22 versus approved Node 24. Docker/Podman/`psql` and `TEST_DATABASE_URL` are absent, so exact PostgreSQL 18.4 remains NOT RUN and the CI consumer remains fail-closed.
- Completion condition: Reviewer records Blocker 0 / Major 0 for `TF03-MAJ-01`; only then can TASK-011 be approved/done and unblock TASK-014.
- Next action: Reviewer independent re-review.

## 2026-08-10: Reviewer → Frontend Developer / TASK-014

- Status: Approved — task done
- Related requirements/decisions: `TF03-MAJ-01` resolution, TASK-010 catalog/DEC-014, TASK-012 quota handoff, TASK-013 checkpoint, DEC-012.
- Changed files: Reviewer synchronized TASK-011 review/task/handoff, task index, and shared status. No product source, manifest/lockfile, migration, CI, `docs`, or Figma was changed by Reviewer.
- Verification: Blocker 0 / Major 0. Direct strict TF-03 typecheck 0 diagnostics; scoped Vitest 6 files/29 tests; exact TF-03 compile/coverage 19 sources/57 artifacts (inherited TF-04 28/84); `git diff --check`; and full task audit PASS. Independent route/injection and compiled runs confirmed replay-before-quota, 409 hash conflict, new-intent reserve, concurrent same-key single reservation, and outage→retry reserve `1→2→2`.
- Known constraints: package scripts were not accepted as PASS on local Node 22; exact PostgreSQL 18.4 remains NOT RUN because Docker/Podman/`psql` and `TEST_DATABASE_URL` are absent. Required CI remains fail-closed for that consumer.
- Completion condition: Met. TASK-014 may consume TF-03's approved handoff; its own task state and scope remain independently owned.
- Next action: Frontend Developer may move TASK-014 through its own ready/in-progress gate.
