# TASK-20260807-003: MVP 도메인·API·안전 계약

- Status: done
- Owner: Backend Developer
- Reviewer: Reviewer
- Created: 2026-08-07
- Updated: 2026-08-07
- Depends on: TASK-20260807-001
- Blocks: Frontend/Backend 구현, 계약 조정
- Files owned: 이 태스크 폴더

## Goal

승인된 요구사항과 DEC-002~008을 구현 가능한 도메인·API·권한·정합성·안전 계약으로 구체화한다.

## Deliverables

- `artifacts/DOMAIN_MODEL.md`
- `artifacts/API_CONTRACT.md`
- `artifacts/AUTHORIZATION_MATRIX.md`
- `artifacts/SAFETY_OPERATIONS.md`
- `artifacts/TEST_CONTRACT.md`
- `artifacts/BACKEND_CONTRACT_RESOLUTION.md`
- Designer/Frontend handoff

## Acceptance criteria

- [x] Draft/Snapshot/Post/Comment/Proposal/Feedback 수명주기와 불변성이 명시된다.
- [x] 좌표·충돌·geometryVersion 계약과 fixture가 정의된다.
- [x] 인증·권한·401/403/404·멱등·revision·트랜잭션이 정의된다.
- [x] withdraw/takedown/report/audit/rate-limit 및 Snapshot 접근 차단이 정의된다.
- [x] 구현 가능한 요청·응답·오류 예제가 포함된다.

## Verification

- 다섯 계약 산출물의 필수 주제와 상호 참조를 점검했다.
- P0 Rectangle fixture, 권한/멱등/경쟁/안전/HMAC/마이그레이션/성능 시험 ID를 `TEST_CONTRACT.md`에 매핑했다.
- R3-A/R4-A는 P0 endpoint에서 비활성이고 별도 승격 계약으로 분리했다.
- Reviewer Major 6/Minor 4와 TASK-002 교차 항목을 `BACKEND_CONTRACT_RESOLUTION.md`에서 계약/시험 위치까지 추적했다.
- Draft 목록 updatedAt snapshot cursor/item DTO, same-wall keep-clear, withdraw note, 필수 jti, Report lifecycle과 OQ-05 cleanup gate를 문서 간 대조했다.
- 공유 `packages/contracts/`, `packages/domain/`, 제품 코드, `docs/api/`, `docs/architecture/`는 변경하지 않았다.
- 문서 태스크이므로 제품 코드 테스트는 실행 대상이 아니다.

## Known constraints and review points

- 인증 provider와 실제 DB/ORM/queue/cache 제품은 구현 태스크에서 선택하되 principal/CSRF/트랜잭션 의미를 바꾸면 안 된다.
- Audit/Report 보존 기간은 OQ-05 미결정이다. Planner 승인 전 destructive cleanup은 비활성이며 숫자 기본값을 두지 않는다.
- trusted proxy topology, moderator 운영 절차, report SLA는 공개 베타 전 운영 게이트다.
- Backend 성능 예산은 production-like 구현 환경에서 후속 측정해야 한다.
- 사용자 remediation 지시에 따라 Draft 정렬은 updatedAt으로 작성했다. 현재 승인 문서/TASK-002의 createdAt 문구는 Planner/Designer 동기화가 필요하며 shared schema 승격 전 닫아야 한다.

## Next action

승인된 계약을 기준으로 기술 기반과 구현 태스크를 분해한다. OQ-05 cleanup은 별도 사용자 결정 전 계속 비활성이다.
