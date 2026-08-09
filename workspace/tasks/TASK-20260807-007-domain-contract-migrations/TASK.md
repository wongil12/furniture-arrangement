# TASK-20260807-007: TF-02 Domain, contracts, migrations

- Status: done
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-07
- Updated: 2026-08-10
- Depends on: TASK-20260807-006
- Blocks: TASK-008, TF-03, TF-04, TF-10
- Files owned: `packages/domain/`·`packages/contracts/` (각 manifest 제외), `apps/api/src/db/`, `infra/migrations/`, this task folder. `.github/workflows/ci-foundation.yml` 임시 remediation 소유권은 Reviewer 승인으로 종료되어 TASK-006/TF-01 foundation owner에게 반환됨

## Goal

승인된 TF-02에 따라 browser/server/test contract export, 순수 P0 domain, migration/fixture 기준선을 만든다.

## Scope

### Included

- browser/server/test conditional exports, runtime DTO/version/safe-integer decode
- pure geometry/text/state domain과 fixture/checksum
- immutable/deferred/unique/check/partial-index migration, safety target guard, restricted audit permission
- OpenAPI generation/diff와 DB contract/migration test 기반

### Excluded

- 모든 manifest·root scripts·`.npmrc`·`pnpm-lock.yaml` 변경(TF-09 single writer checkpoint)
- Draft/publication route, auth/safety service, Web UI 구현
- 승인 전 `docs/api/TEST_CONTRACT.md` 변경(TF-10 별도 계약 태스크)

## Inputs and decisions

- `docs/architecture/IMPLEMENTATION_TASK_MAP.md` TF-02/TF-10
- `docs/architecture/DOMAIN_MODEL.md`, `docs/api/API_CONTRACT.md`, `docs/api/TEST_CONTRACT.md`
- TASK-006 완료 handoff 및 TF-09 manifest checkpoint

## Deliverables

- domain/contracts/migration source와 DB contract evidence
- TF-03/04/05/06 consumer handoff
- missing test catalog gap을 TF-10으로 반환하는 기록

## Acceptance criteria

- [x] browser bundle audit과 runtime DTO/version/safe-integer decoder가 정의된다.
- [x] immutable/deferred/FK/XOR/audit guard 및 restricted reasonNote access를 실제 PostgreSQL migration test로 증명한다.
- [x] migration advisory lock/checksum/DDL policy와 OpenAPI diff를 검증한다.
- [x] defined GEO-V1/HASH/VER/MIG evidence를 consumer handoff에 기록한다.
- [x] manifest/lockfile은 TF-09 request/checkpoint로만 변경하며 직접 수정하지 않는다.
- [x] undefined `PUB-*`/`TX-*`를 acceptance/CI ID로 사용하지 않고 TF-10 승인 catalog gate를 유지한다.

## Verification

TASK-006과 TF-09 checkpoint 뒤 browser export/bundle, migration, DB constraints, OpenAPI diff, fixture checksum을 검증한다.

## Risks and open questions

- 승인 test contract의 dangling case는 TF-10이 실제 승인 IDs를 얻기 전 TF-03 completion에 넣지 않는다.
- DB abstraction이 deferred guard를 표현하지 못하면 SQL migration/repository escape hatch를 사용하되 계약을 약화하지 않는다.
- Reviewer가 `TF02-MAJ-01~03` 해결을 확인해 Blocker 0 / Major 0으로 승인했다. 로컬 dynamic 실행은 host runtime 부재로 `NOT RUN`이며, 실제 성공은 기존 terminal `TF-01 required gate`가 fail-closed로 강제한다.
- CI ownership return: TASK-007의 `.github/workflows/ci-foundation.yml` 임시 single-writer 권한은 종료됐고 TASK-006/TF-01 foundation owner에게 반환됐다.

## Next action

Reviewer 승인과 `done` 동기화 완료. Backend는 TF-03/04, Frontend는 TASK-008/TF-05, Planner·Backend는 TF-10 승인 catalog 보완을 진행할 수 있다. Workflow 변경은 TASK-006/TF-01 foundation owner를 통해서만 수행한다.
