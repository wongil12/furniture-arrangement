# TASK-20260810-012: TF-04 Auth, safety, and operations API

- Status: done
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260807-007, TASK-20260809-009; TASK-20260810-015 Reviewer approval for PostgreSQL schema-consuming acceptance
- Blocks: TASK-20260810-013 dependency checkpoint, TASK-20260810-014
- Files owned by this task: `apps/api/src/auth/`, `apps/api/src/feedback/`, `apps/api/src/safety/`, `apps/api/src/ops/`, `infra/ops/`, their colocated tests, this task folder; all manifests, lockfile, shared contracts/domain, draft/publication modules, migrations, `docs/`, CI and Figma excluded

## Goal

승인된 contract/migration 기준선에 PostgreSQL session/CSRF, feedback reception, withdraw/report/takedown, quota/audit와 운영 경계를 구현하고 보안·장애 격리 evidence를 만든다.

## Scope

### Included

- session idle/absolute TTL, rotate/logout/revoke/outage, OIDC PKCE state/nonce/returnTo/internal grants, CSRF lifecycle
- Feedback, safety actions, anonymous report scope, rate/quota reservation, audit/observability, `infra/ops/` adapter configuration
- service/ports/security/fault paths와 SQL adapter contract implementation; migration DDL/role grant 수정은 TASK-015가 단일 소유
- AUTH-01~12, FDBK-01~18, SAFE-01~32, PROXY-01~21, IDEM-01~10, OBS-01~08와 cleanup-disabled evidence

### Excluded

- Draft/publication/comparison modules (TASK-011)
- manifest/lockfile/package script/`.npmrc` 변경 (TASK-013 TF-09-C only)
- shared contracts/domain/migrations, `docs/`, CI/Figma, provider account/secret 생성

## Inputs and decisions

- approved implementation map TF-04, TASK-007 consumer handoff, TASK-009 approved checkpoint
- DEC-004 authorization, DEC-006 idempotency, DEC-007 safety/anonymous report, DEC-012

## Deliverables

- auth/feedback/safety/ops source 및 module-level fault/security evidence
- exact dependency request 또는 explicit no-request artifact for TASK-013
- TASK-011/014/Reviewer auth-session-CSRF consumer handoff

## Acceptance criteria

- [x] session, OIDC, CSRF, feedback/safety/quota/audit service/ports/security/fault behavior가 approved contracts와 DEC에 일치한다.
- [x] raw token/IP/secret 노출 없이 exact anon scope, hashed claim expiry, Redis/DB failure isolation과 OQ-05 cleanup-disabled 경계를 검증한다.
- [ ] schema-consuming PostgreSQL acceptance는 TASK-015 Reviewer 승인 뒤에만 실행·PASS 주장하며, approved auth/OIDC/internal-grant tables와 Feedback/Report UPDATE grants를 소비한다.
- [x] dependency request를 TASK-013에 넘기고, checkpoint 전 manifest/lockfile/package script를 직접 수정하지 않는다.
- [x] TF-03 module, shared contract/domain/migration, `docs/`, CI/Figma 경계를 유지한다.

## Verification

AUTH/FDBK/SAFE/PROXY/IDEM/OBS defined cases와 malformed/expired/replay/Redis/DB fault paths를 독립 재현 가능한 evidence로 남긴다. service/ports/security/fault 및 SQL adapter contract는 TASK-015와 병렬로 진행할 수 있으나, schema-consuming PostgreSQL evidence는 TASK-015 Reviewer 승인 gate 뒤에만 PASS로 기록한다. provider secret 또는 실제 계정은 사용하지 않는다.

## Risks and open questions

- 공급자/region/topology 결정은 TF-08 범위이며, adapter가 승인 계약을 충족하지 못하면 구현을 멈추고 Planner에 반환한다.
- endpoint contract가 확장돼야 하면 source 변경 전에 DEC/Reviewer 절차를 요청한다.
- approved schema가 없는 상태에서 table/grant를 TASK-012가 직접 생성하거나 변경하지 않는다.

## Next action

Reviewer가 `TF04-MAJ-01~04`와 `TF04-MIN-01`이 모두 해소됐음을 확인해 DEC-012에 따라 TASK-012을 `done`으로 종결했다. exact PostgreSQL 18.4 dynamic consumer는 로컬 `NOT RUN`이며 `verifyTf04PostgresConsumer(pool)`의 required CI 실행 전 세 번째 acceptance item은 체크하지 않는다. TASK-011 owner는 `TASK011_QUOTA_HANDOFF.md`의 consumer 연결을 완료한다.
