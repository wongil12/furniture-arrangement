# Reviewer report

- Reviewer: Reviewer
- Reviewed at: 2026-08-10
- Verdict: Approved
- Finding count: Blocker 0 / Major 0 / Minor 0 / Suggestion 0

## Findings

| Severity | Finding | Evidence | Owner | Resolution |
|---|---|---|---|---|
| Major | `TF03-MAJ-01` — Comment/Proposal command가 `FeedbackCreationQuota.reserve()`를 기존 Idempotency-Key/hash record 조회보다 먼저 호출한다. 동일 성공 key replay도 quota를 다시 소비하며, rate-store outage/rate limit이면 최초 201 replay 대신 503/429가 된다. | `replayBeforeQuota()`가 store/scope/operation/key 단위로 직렬화해 기존 record를 먼저 확인한다. Comment RATE 및 Proposal OUTAGE replay route injection은 최초 201과 동일 payload/replay=true를 반환하고 reserve count를 각각 1, 3으로 유지했다. hash mismatch는 409/추가 reserve 없음이고, 새 key만 reserve한다. | Backend Developer / TASK-011 | Resolved — independent re-review 2026-08-10 |

## Verification performed

- TASK-010 approved `PREAD-01~12`/`FAULT-01~05`, DEC-014 live keyset, TASK-012 `FeedbackCreationQuota` handoff, TASK-013 approved checkpoint와 owned Draft/Post/Proposal/Comparison source·tests를 대조했다.
- Direct installed TypeScript compiler: TF-03 strict no-emit PASS (0 diagnostics); exact 19-source TF-03 production compile PASS. Production coverage verifier PASS: TF-03 19 sources/57 artifacts, TF-04 inherited 28 sources/84 artifacts; test artifacts 0. `git diff --check` PASS.
- Direct strict TF-03 typecheck PASS (0 diagnostics); scoped Vitest PASS: 6 files / 29 tests. Exact production compile and independent coverage verification PASS: TF-03 19 sources / 57 artifacts; inherited TF-04 28 / 84; no test artifact. `git diff --check` PASS.
- Fastify injection independently reproduced Comment replay during RATE and Proposal replay during OUTAGE without a second reserve, both same-key hash conflicts (409/no reserve), new-key RATE/OUTAGE reservations, and held concurrent same-key Comment reserve-once behavior. A compiled outage → retry → stored replay run observed reserve calls `1 → 2 → 2`, with one Comment and one idempotency record after the successful retry.
- Public list tuple ordering/filter/cursor resource binding, live later append/newly hidden exclusion, frozen owner Draft cursor, publish/proposal rollback points, effective-public read boundary, comparison integrity and SQL retry/lock statement contracts were inspected. No additional Blocker/Major was found in those owned paths.
- The normal package-script (`pnpm --filter @furniture-arrangement/api run …`) baseline was not accepted as PASS: this host is Node `22.22.0`, while the approved baseline is Node 24. Direct installed binaries are local static/test evidence only.
- Exact live PostgreSQL 18.4 is **NOT RUN**: Docker, Podman, and `psql` are absent and `TEST_DATABASE_URL` is unset. It remains a required CI fail-closed consumer check, not a local pass.

## Residual risks

- The Major must be corrected without moving quota into the content transaction: the approved handoff requires quota reservation before the new-command transaction. A safe replay lookup/serialization strategy must preserve the contract’s replay-first result and avoid a race that double-reserves quota.
- Public child cursors intentionally have live keyset, not frozen-membership, semantics under DEC-014; new later rows may appear and newly hidden rows must disappear.

## Approval checklist

- [x] Blocker 없음
- [x] Major 없음
- [x] 수용 기준 충족
- [x] 잔여 위험과 승인 범위 명시

`TF03-MAJ-01` is resolved. Under DEC-012, Blocker 0 / Major 0 is final approval: TASK-011 moves to `approved` then `done`; TASK-014's TF-03 prerequisite is open.
