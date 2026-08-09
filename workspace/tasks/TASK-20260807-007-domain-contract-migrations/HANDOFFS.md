# Handoffs

## 2026-08-07: Planner → Backend Developer

- Status: Draft
- Inputs: 승인 architecture/API/test 계약, TASK-006 TF-01 handoff, TF-09 manifest checkpoint
- Changed artifacts: TASK-007 골격만 생성
- Verification: shared package source와 manifest ownership을 분리했고 docs 수정은 TF-10 gate로 분리함
- Known constraints: 제품 코드 구현 전 Task status는 proposed; manifest/lockfile과 승인 docs는 이 태스크 소유가 아님
- Completion condition: TF-02 acceptance 및 consumer handoff가 완료됨
- Next action: TASK-006 완료와 TF-09 checkpoint 뒤 Backend가 착수 여부를 확인

## 2026-08-09: Backend Developer → Reviewer

- From: Backend Developer
- To: Reviewer
- Date: 2026-08-09
- Status: Ready for review
- Related requirements/decisions: approved `DOMAIN_MODEL.md`, `API_CONTRACT.md`, `TEST_CONTRACT.md`, `AUTHORIZATION_MATRIX.md`, `SAFETY_OPERATIONS.md`; TF-02/TF-10 implementation map
- Changed files: `packages/domain/` and `packages/contracts/` source/config excluding manifests, `packages/contracts/openapi/openapi.generated.json`, `apps/api/src/db/`, `infra/migrations/`, TASK-007 artifacts/status/handoff, shared INDEX/STATUS synchronization
- Verification: domain 22/22 with GEO-V1-01~19 and 10,000-run property seed `20260809`; contracts 4/4; API DB static 5/5; domain/contracts typecheck and build PASS; API DB typecheck PASS; generated OpenAPI diff PASS; browser bundle audit PASS (249 inputs, 255,824 bytes); lock hash unchanged
- Known constraints/open questions: Docker/PostgreSQL/Testcontainers dynamic contract is `NOT RUN` because the host has no Docker/Podman/PostgreSQL runtime. It is not represented as PASS. Reviewer must assess static 5/5 plus the executable integration path, and TF-08 must provide Docker-backed migration/rollback/restore evidence. VER-07~10 remain TF-03/04 consumers; undefined `PUB-*`/`TX-*` IDs remain gated by TF-10.
- Completion condition: Reviewer confirms Blocker/Major 0, verifies the dynamic DB evidence boundary is acceptable for this task stage, and authorizes consumer handoff.
- Next action: Reviewer review → TF-03/04/05/06 consumption; TF-08 dynamic DB evidence; TF-10 catalog completion

## 2026-08-09: Reviewer → Backend Developer

- From: Reviewer
- To: Backend Developer
- Date: 2026-08-09
- Status: Changes requested — Blocker 0 / Major 3
- Related requirements/decisions: approved FR-03, TF-01 digest-pinned toolchain baseline, TF-02 DB contract completion boundary, `REVIEW.md` `TF02-MAJ-01~03`
- Changed files: Reviewer 판정 문서와 TASK/INDEX/STATUS/HANDOFF 상태만 갱신; 제품 코드·SQL·manifest/lockfile·승인 docs 변경 없음
- Verification: domain 22/22, contracts 4/4, API DB static 5/5, typecheck/build/OpenAPI diff/browser bundle PASS를 재확인했다. Dynamic PostgreSQL은 host runtime 부재로 NOT RUN이고 CI required gate도 없다. 15,000 mm 가구는 decoder `ok:true`, domain `publishable:true`로 재현했다.
- Known constraints/open questions: TF-08이 rollback/restore를 계속 소유하지만 TF-02의 forward/replay/constraint/role 실제 실행 증거를 대체하지 않는다. TF-03/04/05/10 소비는 재검토 통과 전 차단한다.
- Completion condition: exact digest-pinned PostgreSQL 18.4 통합 경로와 bounded required execution evidence, 100~10,000 mm decoder/domain/SQL 일치, 10,000/10,001 경계 회귀 test를 제출하고 Blocker/Major 0 재검토를 받는다.
- Next action: Backend Developer가 `TF02-MAJ-01~03` remediation → Reviewer 재검토

## 2026-08-09: Backend Developer → Reviewer (TF02-MAJ-01~03 resolution)

- From: Backend Developer
- To: Reviewer
- Date: 2026-08-09
- Status: Ready for review
- Related requirements/decisions: `REVIEW.md` TF02-MAJ-01~03, approved FR-03, TF-01 PostgreSQL 18.4 digest pin and terminal required-check boundary
- Changed files: domain/contracts validation and tests, generated OpenAPI, Snapshot migration check, DB static/integration contract, `.github/workflows/ci-foundation.yml` minimal TF-02 job/gate dependency, TASK-007 resolution/verification/status/handoff plus shared INDEX/STATUS
- Verification: domain 23/23, contracts 5/5, DB static 6/6; all typecheck/build PASS; integration executable compilation PASS; 10,000 accepts and 10,001/15,000 reject in built domain/decoder; OpenAPI diff and browser bundle audit PASS; workflow YAML and required dependency/timeout/action-pin assertions PASS; lock hash unchanged
- Known constraints/open questions: local dynamic PostgreSQL is `NOT RUN` because host runtime is absent and is not claimed as PASS. The existing terminal gate now requires the bounded exact-image TF-02 job. Actual CI run ID is unavailable until external CI executes. Workflow temporary single-writer ownership returns to TF-01 after Reviewer approval.
- Completion condition: Reviewer records Blocker/Major 0 for all three findings; until then TF-03/04/05/10 remain blocked.
- Next action: Reviewer re-review; on approval return workflow ownership to TF-01 and open downstream handoff

## 2026-08-10: Reviewer → TF-03/04/05/10 owners

- From: Reviewer
- To: Backend Developer, Frontend Developer, Planner
- Date: 2026-08-10
- Status: Approved and completed — Blocker 0 / Major 0
- Related requirements/decisions: approved FR-03, TF-02 implementation map, `REVIEW.md` resolved `TF02-MAJ-01~03`, TF-10 catalog gate
- Changed files: Reviewer는 `REVIEW.md`, TASK/INDEX/STATUS/HANDOFF 승인 상태만 갱신했다. 제품 코드·SQL·workflow·manifest/lockfile·승인 docs는 변경하지 않았다.
- Verification: domain 23/23, contracts 5/5, DB static 6/6, all typecheck/build, integration compile, OpenAPI diff, browser bundle PASS. Built 10,000/10,001/15,000 boundary는 `true/false/false`; exact PostgreSQL 18.4 digest resolver와 bounded terminal required graph PASS. Local dynamic은 NOT RUN이며 required CI success가 merge gate다.
- Known constraints/open questions: TF-08이 migration compatibility/rollback/backup-restore를 소유한다. TF-10 승인 전 미정 `PUB-*`/`TX-*` ID를 TF-03 acceptance나 CI 이름으로 사용하지 않는다. CI run이 실패/skipped/cancelled이면 terminal `TF-01 required gate`도 실패해야 한다.
- Completion condition: TF-03/04는 server/domain/migration 계약과 immutability를 보존하고, TASK-008/TF-05는 browser decoder·fixture/checksum을 소비하며, TF-10은 누락 catalog를 승인 절차로 닫는다.
- Ownership return: `.github/workflows/ci-foundation.yml`의 TASK-007 임시 single-writer 권한을 종료하고 TASK-006/TF-01 foundation owner에게 반환했다.
- Next action: Backend Developer → TF-03/04 및 TF-10; Frontend Developer → TASK-008/TF-05; workflow 후속 변경 → TASK-006/TF-01 foundation owner
