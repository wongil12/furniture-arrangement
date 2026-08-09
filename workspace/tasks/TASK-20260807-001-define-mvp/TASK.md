# TASK-20260807-001: MVP 범위와 요구사항 정의

- Status: done
- Review transition: `user_approval` → 사용자 Gmail `changes_requested` → Planner 분석 → Designer·Backend `changes_requested` → Planner 수정 완료 → `agent_review` → Reviewer UC-MAJ-01 `changes_requested` → Planner 해결 완료 → `agent_review` (Reviewer 재검토 대기)
- Owner: Planner
- Contributors: Designer, Backend Developer
- Reviewer: Reviewer
- Created: 2026-08-07
- Updated: 2026-08-07
- Depends on: 없음
- Blocks: UX 설계, 도메인/API 설계, 프론트엔드 구현
- Files owned by this task: `workspace/tasks/TASK-20260807-001-define-mvp/` (Planner owns `TASK.md`, `HANDOFFS.md`, `artifacts/*` until collaboration review completes; Backend must be explicitly assigned before any shared contract file is edited.)

## Goal

가구 배치 커뮤니케이션의 MVP 범위, 핵심 사용자, 사용자 흐름, 기능·비기능 요구사항과 수용 기준을 구현 가능한 수준으로 정의한다.

## Scope

### Included

- 핵심 사용자 유형과 해결할 문제
- 집 구조·가구 등록 및 2D 배치 작성
- 배치 게시와 댓글형 가이드
- 원본을 보존하는 파생 재배치 제안
- 원안과 제안안 비교
- MVP 공개 범위, 권한, 접근성 원칙
- 기능별 수용 기준과 후속 태스크 분해

### Excluded

- 제품 코드 구현
- 상세 UI 시안
- 최종 DB/API 계약
- 3D 렌더링과 실시간 공동 편집

## Inputs and decisions

- `workspace/shared/PROJECT_BRIEF.md`
- `workspace/shared/DECISIONS.md`
- 원본 배치를 파생 제안이 덮어쓰지 않는다는 원칙

## Deliverables

- `artifacts/PRODUCT_BRIEF.md`
- `artifacts/USER_FLOWS.md`
- `artifacts/REQUIREMENTS.md`
- `artifacts/ROADMAP.md`
- `artifacts/REVIEW_RESOLUTION.md`
- `artifacts/USER_CHANGE_RESPONSE.md`
- `artifacts/CHANGE_REVIEW_RESOLUTION.md`
- 공유 `workspace/shared/DECISIONS.md`의 DEC-002~007 Proposed 기준선
- 공유 `workspace/shared/DECISIONS.md`의 DEC-008 Proposed 기준선
- Designer 및 Backend Developer 대상 handoff

## Acceptance criteria

- MVP와 후속 범위가 명확히 분리되어 있다.
- 주요 흐름마다 정상·빈 상태·오류·권한 예외가 정의되어 있다.
- 요구사항마다 검증 가능한 수용 기준이 있다.
- 구조·가구·배치·파생 제안의 용어가 일관된다.
- Designer와 Backend Developer가 추가 추측 없이 후속 작업을 시작할 수 있다.

## Verification

- Planner 자체 점검
- Designer·Backend Developer 협업 검토 완료: `artifacts/DESIGN_REVIEW.md`, `artifacts/BACKEND_REVIEW.md`의 Major 반영 완료
- Reviewer 독립 검토
- Gmail 사용자 승인

## Risks and open questions

- OQ-01: DEC-003 기준선의 사용자 표시 단위·보호영역 시각화 검증.
- OQ-02: code point 서버 한도와 UI 글자 수 표시의 상세.
- OQ-03: P1 복원·일반 soft delete/version·보존 기간.
- OQ-04: 동일 Proposal의 확인 문구와 분석 이벤트 상세.
- OQ-05: DEC-007의 운영자 권한·신고 SLA·보존·통지 운영 runbook.
- OQ-06: 직교 다각형 Shape spike 통과와 R3-A 승격 여부(시작점/winding별 wall anchor 보존 포함).
- OQ-07: R4-A 3D 프리뷰 지원 기기·성능 예산·자산 전략.
- OQ-08: P1 답글/가구 앵커/알림 우선순위와 Feedback 상태 감사 범위.

## Next action

사용자 Gmail 승인을 기록하고 승인 문서를 `docs/product/`로 승격했다. 후속 UX/Figma 명세와 Backend 계약 태스크를 시작한다.
