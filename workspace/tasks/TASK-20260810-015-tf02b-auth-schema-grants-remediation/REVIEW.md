# Reviewer report

- Reviewer: Reviewer
- Reviewed at: 2026-08-10
- Verdict: Approved
- Finding count: Blocker 0 / Major 0 / Minor 0 / Suggestion 0

## Findings

새 finding은 없다.

| Previous finding | Resolution | Evidence |
|---|---|---|
| `TF02B-MAJ-01` — required PostgreSQL executable이 0003 이전 기존 principal backfill을 실행하지 않았다. | **Resolved** | executable은 exact migration ID `0001,0002,0003`을 요구한 뒤 0001/0002만 적용하고 기존 principal 1건과 `internal_role_grants` 부재를 확인한다. 이어 0003만 적용해 같은 principal의 USER/version 0/single-row backfill을 live query로 검증하고, 별도 신규 principal은 `furniture_app`의 `user_id`-only INSERT로 bootstrap한다. duplicate bootstrap, role/version 선택, grant UPDATE와 over-broad column/table access를 거절한 뒤 full catalog replay가 0건임을 요구한다. |

## Independent verification

- 실제 실행 순서는 exact `0001,0002,0003` discovery → 0001/0002 적용 → 기존 principal seed → principal count 1 및 grant table absent precondition → 0003-only 적용 → USER/version 0/single-row backfill → 신규 principal → `furniture_app` default bootstrap/negative ACL → full replay 0이다.
- negative 경계는 session/OIDC hash·state 변경, internal grant UPDATE 및 role/version 지정 INSERT, Feedback `kind`, Report `reason_code`, immutable Snapshot/audit, `reason_note`, `schema_migrations` 위조를 거절한다. catalog query는 grant SELECT와 `user_id` column INSERT만 허용하고 table INSERT, roles INSERT, grant UPDATE, auth hash/OIDC state UPDATE, app restricted audit 및 auditor auth SELECT가 false임을 요구한다.
- `0003_tf02b_auth_schema_grants.sql` SHA-256은 이전 검토와 같은 `6379554fff13c2f8b8858c6a1c6fd5e48ae2c16c8b6ce328744f7336886c44ce`다.
- `CI=true pnpm --filter @furniture-arrangement/api typecheck:db-contract` — PASS.
- `CI=true pnpm --filter @furniture-arrangement/api test:db-contract` — PASS, 2 files / 9 tests. 추가 static test는 remediation sequence marker의 존재와 순서를 검증한다.
- migration discovery/checksum/DDL policy는 exact 0001/0002/0003, unique ID, SHA-256, transactional marker를 유지한다. runner는 advisory lock과 per-migration transaction 안에서 DDL과 ledger를 함께 기록하고 checksum/policy drift를 거절한다.
- exact runtime source는 Compose의 `postgres:18.4-bookworm@sha256:882236b897e39051d2368c5ccc6cda944904723506b2dfc97f2a8f5bc9afa382`다. unchanged required job은 executable을 compile한 뒤 180초 제한으로 실행하고 terminal `TF-01 required gate`는 job result exact `success`를 요구한다. 실패·취소·skip은 fail closed다.
- 로컬 host에는 Docker/Podman/`psql`이 없어 live PostgreSQL은 **NOT RUN**이며 PASS로 기록하지 않았다. 실제 CI success는 downstream merge gate에서 계속 집행돼야 한다.
- `git diff --check` PASS. TASK-015 remediation은 DB fixture/test와 task evidence만 바꿨고 migration, CI, manifest/lockfile, shared contracts/domain, `docs/`, Figma에는 drift가 없다. 병렬 TASK-012 service source는 별도 소유권이다.

## Residual risks and scope

- required CI가 실제로 실행되기 전 live PostgreSQL 결과는 계속 NOT RUN이다. required job이 성공하지 않으면 terminal gate도 통과해서는 안 된다.
- TASK-012 schema-consuming adapter acceptance는 별도 검토 대상이다. 이 리뷰는 그 실행 start gate만 개방하며 TASK-012 결과를 미리 PASS로 판정하지 않는다.
- OQ-05 Audit/Report cleanup은 계속 비활성이고 additive 0003에는 destructive down migration이 없다.
- 이 판정은 DEC-012의 Reviewer 단일 최종 승인 게이트이며 Gmail 회신은 요구하지 않는다. `docs/` 승격은 소유 역할 또는 Root의 후속 범위다.

## Approval checklist

- [x] Blocker 없음
- [x] Major 없음
- [x] 수용 기준 충족
- [x] 잔여 위험과 승인 범위 명시

Reviewer 품질 게이트는 통과했다. verdict는 **Approved**이며 TASK-012 schema-consuming PostgreSQL acceptance start gate를 개방한다.
