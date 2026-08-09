# Handoffs

## 2026-08-07: Backend Developer → Reviewer

- From: Backend Developer
- To: Reviewer
- Date: 2026-08-07
- Status: `agent_review` / Ready for review

### Goal

승인된 제품 요구사항과 DEC-002~008을 구현 가능한 도메인·API·권한·안전·테스트 계약으로 구체화한 결과를 독립 검토한다.

### Inputs and decisions

- 승인 문서: `docs/product/PRODUCT_BRIEF.md`, `USER_FLOWS.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `USER_CHANGE_RESPONSE.md`
- 결정: `workspace/shared/DECISIONS.md` DEC-002~008
- 요구사항: FR-01~12/15/20, NFR-01/02/04/06/07와 R3-A/R4-A 승격 경계

### Changed artifacts

- `artifacts/DOMAIN_MODEL.md`: Aggregate, 불변성, geometry, FK/제약, 트랜잭션, migration/rollback
- `artifacts/API_CONTRACT.md`: 요청·응답·오류, endpoint, Snapshot 접근 차단, P0 성능 예산
- `artifacts/AUTHORIZATION_MATRIX.md`: principal, 401/403/404, actor×상태×행위, CSRF/IDOR/cache 경계
- `artifacts/SAFETY_OPERATIONS.md`: withdraw/takedown/report/audit/rate-limit, trusted proxy, 회전 HMAC/TTL
- `artifacts/TEST_CONTRACT.md`: fixture, 동시성/fault injection, 보안, 성능, migration 증거 계약
- 태스크 `TASK.md`, `HANDOFFS.md`, `artifacts/README.md`와 인덱스/공유 상태를 `agent_review`로 동기화했다.

### Verification

- 다섯 산출물에서 Draft/Snapshot/Post/Comment/Proposal/Feedback, geometry version, 권한, 멱등/revision, 안전 운영, 직접 Snapshot 차단, HMAC/trusted proxy, 성능 예산의 존재를 점검했다.
- 같은 상태 no-op/stale revision, parent effective visibility, author withdrawal↔moderator takedown 경쟁의 결과를 계약과 테스트 ID에 함께 기록했다.
- 제품 코드/DB가 아직 없으므로 실행 테스트 대신 구현 수용 테스트 계약을 작성했다.
- `packages/contracts/`, `packages/domain/`, `docs/api/`, `docs/architecture/` 및 Gmail 상태는 변경하지 않았다.

### Known constraints and open questions

- 실제 기술 스택 선택은 후속 구현 태스크 범위다.
- 이 최초 handoff의 고정 보존 기본값 주장은 Reviewer BE-MAJ-06 해결에서 폐기됐다. 현재 계약은 OQ-05 결정 전 숫자 기본값과 destructive cleanup을 두지 않는다.
- Report SLA, moderator 권한 부여, trusted proxy topology와 secret rotation runbook은 공개 베타 운영 게이트다.
- R3-A/R4-A는 Core MVP가 아니라 feature flag와 별도 승격 fixture를 통과해야 한다.

### Acceptance criteria

- Blocker/Major가 없고 FR/NFR→계약→테스트 추적이 완전하다.
- 숨김 리소스의 404, public 정책 403, 보호 쓰기 401이 endpoint 전반에서 일관된다.
- Snapshot/Proposal 불변성과 transaction/fault/race 결과가 데이터 제약으로 구현 가능하다.
- 익명 신고가 raw IP 저장 없이 spoof-resistant하게 제한되고 장애 시 fail-closed한다.
- migration/rollback과 P0 성능 예산이 검증 가능한 형태다.

### Next action

Reviewer가 `REVIEW.md`에 Blocker/Major/Minor를 기록한다. Blocker/Major가 없을 때만 사용자 승인 요청 준비 단계로 진행한다.

## 2026-08-07: Backend Developer → Designer, Frontend Developer

- From: Backend Developer
- To: Designer, Frontend Developer
- Date: 2026-08-07
- Status: `agent_review` / Ready for review

### Goal

UI/접근성 명세와 후속 공유 계약 조정에서 Backend 응답·상태 의미를 동일하게 사용한다.

### Inputs and decisions

- `artifacts/API_CONTRACT.md`, `AUTHORIZATION_MATRIX.md`, `TEST_CONTRACT.md`
- DEC-003 좌표/keep-clear, DEC-005 오류 의미, DEC-008 Feedback 결정 기록

### Changed artifacts

제품/공유 패키지는 변경하지 않았으며 이 태스크의 문서 계약만 제공한다.

### Verification

- Draft `publishable=false` 저장 성공과 publish 422를 구분했다.
- 401/403/404, 409 revision, 422 geometry/conflict, 429/503 UI 분기 입력을 정의했다.
- Comment/Proposal 응답의 `FeedbackView`, 공개 상태 count/filter, comparison DTO를 정의했다.

### Known constraints and open questions

- 최종 TypeScript schema/코드 생성은 단일 소유자 계약 조정 태스크 뒤에 수행한다.
- Designer 병렬 산출물과 충돌하는 필드명/오류 표시가 있으면 이 문서를 직접 덮어쓰지 말고 조정 항목으로 반환한다.

### Acceptance criteria

- 오류 `fieldErrors.path`/`conflicts`가 화면 필드·Canvas·목록에 연결 가능하다.
- Feedback status/revision/no-op과 회수된 404 상태가 F5 명세와 일치한다.
- Snapshot이 독립 fetch되지 않고 Post/Proposal/Comparison 응답에서 소비 가능하다.

### Next action

Designer/Frontend가 조정 이슈를 Reviewer/계약 조정 태스크에 전달한다. 공유 패키지는 단일 소유자 지정 전 수정하지 않는다.

## 2026-08-07: Backend Developer → Reviewer, Planner, Designer

- From: Backend Developer
- To: Reviewer; Planner/Designer는 교차 계약·결정 후속
- Date: 2026-08-07
- Status: `agent_review` / Ready for review

### Goal

TASK-003 Reviewer Major 6/Minor 4와 TASK-002 교차 계약을 반영한 Domain/API/Auth/Safety/Test 계약을 재검토한다.

### Inputs and decisions

- finding 원본: `REVIEW.md`와 TASK-002 `REVIEW.md`
- 해결 추적: `artifacts/BACKEND_CONTRACT_RESOLUTION.md`
- 기존 승인 결정: shared DEC-002~008; OQ-05는 여전히 미결정
- 이번 명시적 지시로 Backend Draft 목록은 `(updatedAt DESC,id DESC)`를 사용하며 shared DEC는 수정하지 않았다.

### Changed artifacts

- `DOMAIN_MODEL.md`: Draft snapshot cursor/projection, same-wall geometry, withdrawal fact, Report aggregate/event, 필수 jti scope, subtype guard, publish audit, OQ-05 migration gate
- `API_CONTRACT.md`: discriminated Draft DTO, Feedback 409/counts, withdrawal note, challenge jti, Report GET/status endpoint와 전이
- `AUTHORIZATION_MATRIX.md`: Report MODERATOR/AUDITOR/assignee 권한과 predicate
- `SAFETY_OPERATIONS.md`: note 보존/redaction, jti single-use, Report lifecycle, 미결정 retention
- `TEST_CONTRACT.md`: geometry/Draft/withdraw/jti/Report/Feedback/migration·race fixture와 추적 범위
- `BACKEND_CONTRACT_RESOLUTION.md`: finding별 해결 위치와 OQ-05 Planner 결정 요청
- `TASK.md`, `HANDOFFS.md`, `INDEX.md`, shared `STATUS.md`: `agent_review` handoff 동기화

### Verification

- Major/Minor key phrase와 stale 고정 보존값/선택적 jti/cross-wall invalid fixture를 정적 검색했다.
- Report 상태·revision·권한·audit/idempotency, withdrawal note request→fact→audit, issuer+jti scope를 다섯 계약에서 교차 대조했다.
- 제품 코드/DB가 없는 계약 태스크라 실행 테스트는 없고 자동화 수용 기준을 TEST에 추가했다.
- `REVIEW.md`, shared `DECISIONS.md`, Gmail, Figma, `docs/`, `packages/contracts`, `packages/domain`은 변경하지 않았다.

### Known constraints and open questions

- 현행 승인 문서/TASK-002는 createdAt 정렬을 적지만 이번 명시 지시는 updatedAt을 요구한다. Planner/Designer가 승인선·UX를 updatedAt으로 동기화해야 교차 계약이 닫힌다.
- OQ-05는 Planner/운영·법무 결정 요청 상태다. 승인 전 Audit/Report 기간 기반 삭제는 금지한다.
- 실제 DB trigger, endpoint, migration 및 concurrency test는 후속 구현 태스크 범위다.

### Acceptance criteria

- Reviewer가 BE-MAJ-01~06과 BE-MIN-01~04에 Blocker/Major가 없음을 확인한다.
- Planner/Designer가 Draft updatedAt 정렬 및 DTO 의미를 승인 문서/UX에 동기화한다.
- OQ-05 결정 전 cleanup off가 migration/운영 설정에서 강제된다.
- Frontend 공유 schema는 위 정렬 교차 계약이 닫힌 뒤 생성한다.

### Next action

Reviewer는 `REVIEW.md` 원본을 보존한 채 재검토 결과를 기록한다. Planner/Designer는 Draft 정렬 교차 문구를 조정하고 Planner는 OQ-05 결정 태스크를 소유한다.

## 2026-08-07: Planner → Reviewer (DEC-009 Draft 목록 정렬 확인)

- From: Planner
- To: Reviewer
- Status: `agent_review` / Ready for review

### Goal

TASK-003 Backend가 이미 사용 중인 소유자 Draft `(updatedAt DESC,id DESC)` snapshot cursor 계약을 DEC-009 및 TASK-002 UX 소비 계약과 정합화했는지 확인한다.

### Inputs and decisions

- shared `DECISIONS.md` DEC-009 Proposed
- TASK-002 `UX_SPEC.md`, `SCREEN_INVENTORY.md`, `DESIGN_DOC_RESOLUTION.md`
- TASK-003 `DOMAIN_MODEL.md` 3.3, `API_CONTRACT.md` 1.2/3, `TEST_CONTRACT.md` DRAFT-14~15

### Changed artifacts

Planner는 Backend 계약 파일을 수정하지 않았다. TASK-002 소비 문구를 `updatedAt,id`와 owner/filter-bound list snapshot으로 맞추고, 공개·일반 목록의 createdAt 정렬은 그대로 둔 공유 결정을 기록했다.

### Verification

내 Draft의 sort tuple, frozen membership cursor, refresh 행동, ACTIVE/PUBLISHED discriminated DTO가 세 TASK-003 계약 산출물과 TASK-002 UX에서 같은 의미인지 대조했다.

### Known constraints and completion condition

DEC-009은 사용자 승인 전 Proposed다. Reviewer는 내 Draft 정렬 예외가 댓글·Proposal·공개 목록 순서를 바꾸지 않는지와 cursor 중복·누락 방지 의미를 확인한다. OQ-05와 Figma blocker는 이 정렬 결정과 별도다.
