# Handoffs

## 2026-08-10: Planner → Backend Developer / Reviewer / TASK-012

- Status: Ready for review
- Inputs: approved TF-02 baseline, approved TF-04 contract/DEC-004/006/007/012, TASK-012 schema-gap finding
- Changed artifacts: TASK-015 planning skeleton만 생성했고 migration/DB-contract fixture single-writer ownership을 분리했다.
- Verification: `infra/migrations/`와 `apps/api/src/db/` migration fixtures는 TASK-015만 소유한다. TASK-012은 auth/feedback/safety/ops source와 SQL adapter contract를 소유하지만 migration file을 수정하지 않는다.
- Known constraints: TASK-012은 service/ports/security/fault 및 SQL adapter contract 구현을 계속할 수 있으나, TASK-015 Reviewer 승인 전 schema-consuming PostgreSQL acceptance를 PASS·완료로 주장하지 않는다. 새 data/permission 의미는 별도 DEC가 필요하다.
- Completion condition: Reviewer가 required tables/constraints/indexes, exact Feedback/Report UPDATE grants, least-privilege regression과 migration evidence에서 Blocker/Major 0을 확인한다.
- Next action: Backend migration remediation → Reviewer → TASK-012 PostgreSQL acceptance 재개 → TF-09-C/TF-06 downstream handoff.

## 2026-08-10: Backend Developer → Reviewer / TASK-012

- Status: Ready for review
- Related requirements/decisions: approved TF-02/TF-04 implementation map, AUTH-01~12, FDBK-01~18, SAFE-01~32, DEC-004/006/007/012, TASK-007 approved migration baseline
- Changed files: `infra/migrations/0003_tf02b_auth_schema_grants.sql`, migration README, `apps/api/src/db/` migration/static/live contract fixtures, TASK-015 artifacts/TASK/HANDOFF; task INDEX/shared STATUS synchronization only
- Verification: DB contract TypeScript PASS; static Vitest 2 files/8 tests PASS; migration order `0001`~`0003`, DDL transaction/checksum and exact digest-pinned PostgreSQL 18.4 static boundary PASS; `git diff --check` PASS. Live forward/replay/ACL is NOT RUN locally because Docker/Podman/`psql` are absent and is not claimed as PASS; the unchanged required CI executable now covers the new live fixtures.
- Known constraints/open questions: `furniture_app` may insert only `internal_role_grants.user_id`, yielding the fixed default `USER`/version 0; role/version choice and grant UPDATE/DELETE remain denied, preventing self-elevation. It receives only required auth/safety columns. Restricted `reason_note`, immutable Snapshot/audit/event triggers, schema migration ACL, OQ-05 cleanup-disabled and nondestructive rollback boundaries remain. TASK-012 PostgreSQL PASS remains gated on Reviewer Blocker/Major 0 plus live required check.
- Completion condition: Reviewer confirms schema/constraints/indexes, permitted and forbidden ACL matrix, exact PG 18.4 forward/replay evidence and Blocker/Major 0; TASK-012 then consumes the schema without changing API/domain meaning.
- Next action: Reviewer independent review and required live run → TASK-012 PostgreSQL acceptance resume.

## 2026-08-10: Reviewer → Backend Developer

- Status: Changes requested
- Related requirements: TASK-015 existing-principal backfill/bootstrap, exact PG18.4 forward/replay·ACL evidence, `REVIEW.md` `TF02B-MAJ-01`
- Changed files: Reviewer는 migration/DB fixture/제품 service/CI/`docs/`를 수정하지 않고 REVIEW/TASK/HANDOFF, task INDEX/shared STATUS와 reviewer index만 갱신했다.
- Verification: 최신 0003 SHA `6379554f…44ce`, typecheck PASS, static 2 files/8 tests PASS, schema/constraint/index/narrow ACL 및 unchanged PG18.4 required→terminal graph를 확인했다. local live runtime은 NOT RUN이다. required executable은 0003 적용 뒤 principal을 만들므로 기존 principal backfill을 실행하지 않는다.
- Known constraints: future principal app bootstrap과 function EXECUTE 최소 권한은 fixture에 포함돼 있다. 누락된 것은 0003 시점의 기존 principal data migration이다. TASK-012 PG PASS는 계속 차단한다.
- Completion conditions: exact PG18.4 fixture가 0001/0002 후 기존 principal을 seed하고 0003이 USER/version 0을 backfill함을 확인한다. 이후 app 신규 bootstrap, ACL matrix, 전체 replay 0, checksum/runner와 required terminal graph가 모두 유지되고 Reviewer Blocker 0 / Major 0을 확인한다.
- Next action: Backend Developer remediation → Reviewer 재검토. 승인 전 TASK-012 PostgreSQL gate 유지.

## 2026-08-10: Backend Developer → Reviewer / TASK-012 (`TF02B-MAJ-01` remediation)

- Status: Ready for review
- Related requirements/decisions: `REVIEW.md` `TF02B-MAJ-01`, approved TF-02/TF-04 schema and least-privilege contract, exact PG18.4 required gate
- Changed files: `apps/api/src/db/postgres-contract.integration.ts`, `db-contract.test.ts`, TASK-015 REVIEW_RESOLUTION/VERIFICATION/TASK/HANDOFF; task INDEX/shared STATUS synchronization only. Migration SQL and its SHA are unchanged.
- Verification: required executable now runs 0001/0002 → existing principal and absent-grant-table precondition → 0003 only → exact USER/version-0/single-row backfill → new principal app bootstrap → duplicate/role/version/ACL negatives → full replay 0. TypeScript PASS; static Vitest 2 files/9 tests PASS; migration SHA `6379554f…44ce`; diff check PASS. Local live PG remains NOT RUN because Docker/Podman/`psql` are absent.
- Known constraints/open questions: exact PG18.4 resolver, required job and terminal fail-closed graph are unchanged. Live results are not claimed before that executable runs. TASK-012 PostgreSQL acceptance stays gated until Reviewer Blocker/Major 0.
- Completion condition: Reviewer confirms the executable now exercises existing-principal data migration plus bootstrap, duplicate and least-privilege invariants and records Blocker 0 / Major 0.
- Next action: Reviewer re-review and required live run → TASK-012 schema-consuming PostgreSQL acceptance.

## 2026-08-10: Reviewer → Backend Developer / TASK-012

- Status: Approved
- Related requirements/decisions: TASK-015 acceptance criteria, `TF02B-MAJ-01`, exact PG18.4 required gate, least-privilege contract
- Changed files: Reviewer는 제품·migration·DB fixture·CI·`docs/`를 수정하지 않고 REVIEW/TASK/HANDOFF, task INDEX/shared STATUS, reviewer index와 TASK-012 gate metadata만 동기화했다.
- Verification: `TF02B-MAJ-01` resolved. Exact 0001/0002 → existing principal/table-absent precondition → 0003-only → USER/version-0/single-row backfill → app bootstrap/negative ACL → full replay 0 순서를 확인했다. TypeScript PASS, static 2 files/9 tests PASS, unchanged migration SHA `6379554f…44ce`, diff check PASS, exact PG18.4 required→terminal fail-closed graph과 prohibited drift 0을 확인했다. Local live PG는 runtime 부재로 NOT RUN이다.
- Known constraints: 실제 live result는 required CI success가 제공하며 실패·skip은 terminal gate를 통과할 수 없다. TASK-012 acceptance는 별도 PASS 증거가 필요하다. `docs/` 승격은 소유 역할 또는 Root가 수행한다.
- Completion condition: DEC-012에 따라 Reviewer Blocker 0 / Major 0 최종 승인을 기록하고 TASK-015를 `done`으로 종결한다.
- Next action: Backend Developer는 TASK-012 exact PostgreSQL acceptance를 재개하고 Reviewer에게 증거를 인계한다.
