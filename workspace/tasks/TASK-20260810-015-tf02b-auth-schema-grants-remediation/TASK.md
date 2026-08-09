# TASK-20260810-015: TF-02-B Auth schema and grants remediation

- Status: done
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260807-007 approved TF-02 migration baseline
- Blocks: TASK-20260810-012 PostgreSQL schema-consuming acceptance; TASK-20260810-014 transitively through TASK-012
- Files owned by this task: `infra/migrations/`, `apps/api/src/db/` migration/DB-contract fixtures only, this task folder; `apps/api/src/auth/`, `feedback/`, `safety/`, `ops/`, manifests/lockfile, shared contracts/domain, `docs/`, CI and Figma excluded

## Goal

승인된 TF-02 migration 기준선의 누락을 최소 범위로 보완한다. `auth_sessions`, OIDC transaction, internal grant persistence를 위한 schema와 `furniture_app`의 Feedback/Report UPDATE 권한을 migration·DB-contract fixture에서만 정정한다.

## Scope

### Included

- approved auth/session/OIDC/internal grant 계약을 저장할 migration tables, constraints, indexes, ownership/role grants
- `furniture_app`의 Feedback/Report UPDATE 권한과 restricted audit/다른 기존 least-privilege 경계의 회귀 검증
- PostgreSQL migration replay/forward and role privilege DB-contract evidence

### Excluded

- auth/session/OIDC service, ports, security/fault flow와 SQL adapter implementation (TASK-012)
- API/DTO/domain contract/permission meaning 변경, product source, manifest/lockfile, CI, `docs/`, Figma
- unrelated schema cleanup 또는 OQ-05 retention cleanup

## Inputs and decisions

- approved implementation map TF-02/TF-04, TASK-007 Reviewer-approved migration baseline
- approved auth/session, authorization, safety operations contract and DEC-004/006/007/012
- TASK-012 schema gap report/handoff

## Deliverables

- exact migration and DB-contract fixture remediation evidence
- TASK-012이 소비할 schema/role/transaction boundary handoff

## Acceptance criteria

- [x] `auth_sessions`, OIDC transaction, internal grant persistence에 필요한 table/constraint/index/grant가 approved contract와 일치한다.
- [x] `furniture_app`가 Feedback/Report 상태·안전 operation에 필요한 UPDATE를 수행할 수 있고, restricted audit·other role privileges가 넓어지지 않음을 증명한다.
- [x] migration forward/replay, 기존 principal backfill과 role privilege DB-contract evidence를 제공하며 local runtime 부재는 PASS로 주장하지 않는다.
- [x] TASK-012 source/ports, API/domain contract, manifest/lockfile, CI, `docs/`, Figma를 수정하지 않는다.

## Verification

Migration DDL/role privilege static checks와 bounded PostgreSQL integration path로 table existence, constraint/index, `furniture_app` permitted UPDATE 및 forbidden audit/over-broad privilege regression을 기록한다.

## Risks and open questions

- table shape 또는 grant semantics가 approved contract에 없는 field/permission을 요구하면 구현 전에 Planner/DEC로 반환한다.
- TASK-012은 이 task Reviewer 승인 전 schema-consuming PostgreSQL acceptance를 통과로 주장하지 않는다.

## Next action

Reviewer가 `TF02B-MAJ-01` sequencing/backfill correction을 재검토해 Blocker 0 / Major 0을 확인했다. DEC-012에 따라 Reviewer 판정을 최종 `Approved`로 확정하고 TASK-015를 `done`으로 종결했다. TASK-012 PostgreSQL schema-consuming acceptance start gate는 개방됐다.
