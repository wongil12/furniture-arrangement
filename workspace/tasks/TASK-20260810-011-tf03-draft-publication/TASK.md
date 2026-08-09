# TASK-20260810-011: TF-03 Draft, publication, and public reading API

- Status: done
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260807-007, TASK-20260809-009, TASK-20260810-010 Reviewer-approved catalog and DEC-014 cursor-membership verdict
- Blocks: TASK-20260810-014
- Files owned by this task: `apps/api/src/modules/drafts/`, `apps/api/src/modules/posts/`, `apps/api/src/modules/proposals/`, `apps/api/src/modules/comparison/`, their colocated tests, this task folder; all manifests, lockfile, shared contracts/domain, common auth middleware, migrations, `docs/`, CI and Figma excluded

## Goal

승인된 TF-02 contract/migration 기준선 위에 Draft 저장·검증·공개, 공개 Post/Comment/Proposal 읽기와 비교 API를 구현하고 PostgreSQL cursor/lock/retry/transaction 증거를 제공한다.

## Scope

### Included

- Draft validation, optimistic revision, idempotent publish, public read/visibility, proposal/comment read, comparison module
- DRAFT-01~17, PROP-01~12, CMP-01~08, VER-01~10 및 defined AUTH/SAFE read boundary
- TASK-010 승인 catalog의 public-list/time-order/transaction-fault cases

### Excluded

- auth/session/CSRF/feedback/safety/ops module (TASK-012)
- manifest/lockfile/package script/`.npmrc` 변경 (TASK-013 TF-09-C only)
- shared contract/domain/migration/API field 변경, `docs/`, CI/Figma

## Inputs and decisions

- approved implementation map TF-03, TASK-007 consumer handoff, TASK-009 approved checkpoint
- TASK-010 Reviewer-approved catalog (start/completion gate)
- DEC-006 idempotency/revision, DEC-007 safety visibility, DEC-009 owner Draft ordering, DEC-012, DEC-014 Reviewer-approved cursor membership

## Deliverables

- Draft/publication/read/comparison module source와 colocated verification evidence
- exact dependency request 또는 explicit no-request artifact for TASK-013
- TASK-012/014/Reviewer consumer handoff

## Acceptance criteria

- [x] Draft revision·idempotency·publish atomicity와 public visibility가 approved contracts/DEC에 일치한다.
- [x] defined test IDs와 TASK-010 approved public/fault cases, DEC-014 verdict에 대해 PostgreSQL cursor/lock/retry/transaction evidence가 있다. Exact live PostgreSQL 18.4 consumer execution is separately `NOT RUN` and remains fail-closed.
- [x] dependency request를 TASK-013에 넘기고, checkpoint 전 manifest/lockfile/package script를 직접 수정하지 않는다.
- [x] shared contracts/domain, auth/safety/ops, migration, `docs/`, CI/Figma 경계를 유지한다.

## Verification

Defined API/domain/DB cases, generated OpenAPI compatibility, request/replay/concurrency fault paths 및 required CI boundary를 evidence로 기록한다. Dynamic runtime 부재는 PASS로 주장하지 않는다.

## Risks and open questions

- 필요 endpoint field/status/permission이 approved contract에 없으면 구현하지 않고 Planner/DEC로 반환한다.
- TASK-010/DEC-014 승인 전 placeholder test ID나 `PREAD-10` membership semantics를 acceptance·CI 이름으로 사용하지 않는다.
- 승인 기술 기반의 Fastify route/injection 경계에 필요한 `fastify@5.11.3`과 `@fastify/type-provider-typebox@5.2.0`이 현재 manifest에 없다. exact request를 `artifacts/DEPENDENCY_REQUEST.md`로 TASK-013에 전달했으며 checkpoint 전 dependency-consuming PASS나 완료를 주장하지 않는다.
- dependency-independent service/SQL adapter는 typecheck 0 diagnostics, Vitest 5 files/25 tests PASS다. live PostgreSQL은 local runtime/URL 부재로 NOT RUN이며 PASS가 아니다.

## Next action

Reviewer 재검토에서 `TF03-MAJ-01`이 해결됐고 Blocker 0 / Major 0으로 최종 승인됐다. 정확한 PostgreSQL 18.4 실행은 계속 `NOT RUN`/CI fail-closed이며, 이 제한은 로컬 승인 범위에 명시적으로 남긴다. TASK-014의 TF-03 선행 게이트는 개방됐다.
