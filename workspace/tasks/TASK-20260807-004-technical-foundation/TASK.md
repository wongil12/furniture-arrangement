# TASK-20260807-004: 기술 기반과 구현 경계 확정

- Status: done
- Owner: Planner
- Contributors: Frontend Developer, Backend Developer
- Reviewer: Reviewer
- Created: 2026-08-07
- Updated: 2026-08-07
- Depends on: TASK-20260807-001, TASK-20260807-003
- Blocks: Frontend/Backend 구현 태스크
- Files owned by this task: `artifacts/TECHNICAL_FOUNDATION.md`, `artifacts/IMPLEMENTATION_TASK_MAP.md`, `HANDOFFS.md`, `TASK.md`

## Goal

승인된 제품·도메인·API 계약을 변경하지 않고 구현할 모노레포, 웹·API 런타임, 저장소, 인증, 시험과 배포 기반을 결정하고 역할별 구현 태스크 경계를 만든다.

## Scope

### Included

- 후보 기술 스택과 선택 근거·트레이드오프
- 앱/공유 패키지 경계와 의존 방향
- DB·migration·transaction·idempotency 구현 전략
- 인증 세션·CSRF·익명 신고 issuer/jti 기반선
- 단위·계약·통합·E2E 시험 체계
- 로컬 개발·CI·배포 환경의 최소 구성
- Frontend/Backend 구현 태스크 분해와 파일 소유권

### Excluded

- 제품 코드 구현
- 미결정 OQ-05 보존 기간 확정
- R3-A 다각형 및 R4-A 3D 구현
- TASK-002의 사용자 승인 및 UX handoff 수행

## Inputs and decisions

- `docs/product/`
- `docs/architecture/`
- `docs/api/`
- `workspace/shared/DECISIONS.md` DEC-002~009

## Deliverables

- `artifacts/TECHNICAL_FOUNDATION.md`
- `artifacts/IMPLEMENTATION_TASK_MAP.md`
- Frontend/Backend feasibility handoff
- 역할별 타당성 검토 및 Reviewer 판정

## Acceptance criteria

- [x] 선택 기술과 대안의 근거가 승인된 계약에 추적된다.
- [x] Frontend/Backend/shared package의 소유권과 의존 방향이 충돌 없이 정의된다.
- [x] transaction, revision, idempotency, cursor, audit/report 요구를 구현할 수 있다.
- [x] 시험·CI·배포 기준과 구현 태스크 순서가 정의된다.
- [x] Frontend Major 5·Backend Major 7의 해결 추적과 재검토 조건이 산출물에 있다.
- [x] Reviewer Major 3·Minor 2의 approval gate, manifest/lockfile 단일 소유, 승인 test-ID 추적 보완이 재검토 대상으로 반영됐다.
- [x] Reviewer R2의 bootstrap-manifest DAG와 TASK-002 최신 UX handoff 상태가 재검토 대상으로 반영됐다.
- [x] Reviewer Blocker/Major 0 후 Gmail 사용자 승인을 요청한다.

## Verification

승인 product/architecture/api와 DEC-002~009을 대조했다. Frontend/Backend 재검토는 모두 Blocker/Major/Minor 0으로 완료됐다. Reviewer Changes requested의 Major 3·Minor 2와 R2 Major 1·Minor 1을 approval gate, bootstrap manifest DAG, manifest/lockfile 단일 소유, 승인된 test-ID 추적, 최신 UX handoff 상태, vendor decision 시점에 반영했다. 제품 코드·공유 패키지·docs는 수정하지 않았다.

## Risks and open questions

- 인증 provider·region·production topology는 TF-08의 명시 decision 전 production deploy를 막는다.
- OQ-05 보존 기간은 별도 사용자 결정 전 cleanup 비활성을 유지한다.
- TASK-002 core frame과 Reviewer visual review는 완료됐으며, 사용자 승인·UX handoff가 Frontend 착수 게이트로 남아 있다.

## Next action

사용자 Gmail 승인을 기록하고 기술 기반 문서를 `docs/architecture/`로 승격했다. TF-09-A bootstrap manifest/lockfile 태스크부터 순차 실행한다.
