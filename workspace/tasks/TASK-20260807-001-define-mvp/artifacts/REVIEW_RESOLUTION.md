# 협업 리뷰 Major 해결 추적

- 태스크: `TASK-20260807-001-define-mvp`
- 기준 리뷰: `DESIGN_REVIEW.md`, `BACKEND_REVIEW.md` (원본 수정 없음)
- 처리 원칙: P0 공개 콘텐츠의 내용은 불변으로 제한하되, 공개 안전을 위한 가시성 회수는 별도 terminal 상태로 둔다. 역할 간 계약은 `DECISIONS.md`의 Proposed 기준선으로 기록하고, OQ에는 구현 기준선 자체가 아니라 승인 전 세부 선택만 남긴다.

| 리뷰 Major | 해결 위치 | 채택한 결정과 근거 | 검증/잔여 OQ |
|---|---|---|---|
| D-MAJ-01 / BE-MAJ-01 | PRODUCT_BRIEF ‘P0 리소스 수명주기와 권한’, REQUIREMENTS FR-06/07/15, USER_FLOWS F1/F2 | P0에서 Public Post/Snapshot은 불변이며 수정·삭제·unpublish·제목/설명 변경을 제거했다. 원본 재현성과 부모/자식 가시성 분기를 가장 작게 유지한다. | Actor/상태/행동은 FR-01·NFR-02, 공개 수명주기 확장은 OQ-03/P1. |
| D-MAJ-01 / BE-MAJ-02 | PRODUCT_BRIEF ‘용어와 불변 데이터’, REQUIREMENTS FR-09/10/15, USER_FLOWS F3 | P0 Proposal도 공개 즉시 불변이다. 정정은 새 Proposal로 하며 version 모델은 P1이다. 원본 보존 원칙을 파생 배치에도 적용한다. | Proposal 불변성/기준 ID는 FR-09/10, version·soft delete는 OQ-03/P1. |
| D-MAJ-02 | PRODUCT_BRIEF ‘MVP 범위’, REQUIREMENTS FR-02/06/14, USER_FLOWS F1 | 빈·불완전·충돌 Draft도 소유자만 저장하고 P0 목록에서 재진입하도록 올렸다. 공개만 유효/제목/가구 조건을 요구한다. | E2E-01, revision/이탈/세션 복구는 FR-12/14. |
| D-MAJ-03 / BE-MAJ-03 | PRODUCT_BRIEF ‘기하·좌표 기준선’, REQUIREMENTS FR-03/05·NFR-01, USER_FLOWS F1 | 구조 요소의 wall/offset/width와 시계방향 기준, 800 mm 보호 사각형, 반개방 교차·접촉 규칙을 명시했다. Canvas와 서버가 같은 사각형을 산출한다. | 800 mm가 실측 안전 규칙은 아니므로 OQ-01; E2E-02 fixture로 교차 검증. |
| D-MAJ-04 | PRODUCT_BRIEF ‘기하·좌표 기준선’, REQUIREMENTS FR-04/11·NFR-01, USER_FLOWS F1/F4 | 가구 x/y는 회전 후 AABB 좌상단, 90/270 폭·깊이 교환, 10 mm 스냅/1 mm 입력, fit/zoom/pan 비저장 상태를 채택했다. | OQ-01 수치 검토, E2E-02/03/08. |
| D-MAJ-05 | REQUIREMENTS FR-04/13, USER_FLOWS F1 ‘구조·가구·배치 조작’, ‘반응형·상태 공통’ | 포인터·터치·키보드 모두 같은 선택/이동/회전 완료 조건으로 수정했다. 목록/속성 패널을 Canvas와 동등한 조작면으로 하고 44 px·live region·Escape/증분을 명시했다. | E2E-03 및 키보드/낭독기·터치 수동 수용 시나리오. |
| D-MAJ-06 | REQUIREMENTS FR-11/13/14·NFR-03, USER_FLOWS F4·‘반응형·상태 공통’, ROADMAP E2E-08 | compact 320~767, medium 768~1023, wide 1024+를 정하고 compact 비교는 원본/제안 탭으로 고정했다. Canvas/패널/저장 영역과 제스처 규칙을 명시했다. | E2E-08와 Designer 상세 breakpoint 명세. |
| D-MAJ-07 | REQUIREMENTS FR-12/14, USER_FLOWS ‘공통’, F1 예외, F2~F4 상태, ROADMAP E2E-04~07 | 화면/하위 영역의 loading/empty/submitting/error/access 상태, 세션 만료, dirty 이탈, 409 복구 및 비교 불가의 다음 행동을 정의했다. | 구현 시 component state와 부분 실패 테스트 필요. |
| BE-MAJ-04 | PRODUCT_BRIEF ‘P0 리소스 수명주기와 권한’, REQUIREMENTS FR-01·NFR-02, USER_FLOWS ‘공통 진입’ | 인증 주체를 `principal.userId`로 고정하고 401/403/404 의미를 구분했다. P0 unpublish를 제외해 자식 가시성 연쇄를 제거했다. | Actor×상태×행동 테스트(E2E-05), 쿠키 선택 시 CSRF. |
| BE-MAJ-05 | PRODUCT_BRIEF P0 범위, REQUIREMENTS FR-12·‘데이터·API 계약 최소선’, USER_FLOWS F1/F2/F3, ROADMAP E2E-04 | operation별 Idempotency-Key, 동일/상이 payload 처리, 24시간 보관, Draft expectedRevision/409과 원자 트랜잭션을 명시했다. | 실제 헤더/본문 형식은 Backend 계약 태스크; E2E-04가 필수. |
| BE-MAJ-06 | PRODUCT_BRIEF ‘용어와 불변 데이터’, REQUIREMENTS FR-06/09/10/11·‘데이터·API 계약 최소선’, USER_FLOWS F3/F4 | Snapshot이 방·구조·스냅샷 가구·배치를 자체 보존하고 Proposal/비교는 snapshotFurnitureId의 완전 집합을 사용한다고 고정했다. | 후속 스키마 표현은 Backend 소유; E2E-06/07로 불변성 확인. |

## Minor·제안 반영 범위

리뷰 Major를 해결하는 데 직접 필요한 Minor/제안도 함께 반영했다: 오류 요약 초점, 성공 후 발표/초점, code point 텍스트 한도, 동일 Proposal 확인, 충돌의 시각·텍스트 연결, 댓글 정렬/표시, 키보드 도움말, 비교 목록 강조, 오류 응답/목록 cursor 기준이다. undo/redo와 공개 콘텐츠의 일반 수정·복원은 P1(FR-16~17/OQ-03)에 남겼다. 신고·작성자 withdraw·운영자 takedown·남용 방지는 이후 Reviewer Major 반영에서 P0(FR-15/NFR-06, DEC-007)으로 승격됐다.

## 검토 요청

Reviewer는 위 추적표의 각 행이 지목한 문서 위치에 실제로 반영되었는지, 그리고 OQ-01~OQ-05가 구현 중 임의로 확정되지 않도록 표시됐는지를 독립 확인한다.

## Reviewer Major 해결 (2026-08-07)

| 리뷰 Major | 해결 위치 | 채택한 Proposed 기준선과 근거 | 검증/잔여 OQ |
|---|---|---|---|
| R-MAJ-01 | `workspace/shared/DECISIONS.md` DEC-002~007; PRODUCT_BRIEF ‘Proposed 결정과 승인 전 미결정 사항’; REQUIREMENTS ‘Proposed 결정과 OQ’; ROADMAP 기준선 | 좌표/기하(DEC-003), Draft·공개 수명주기(DEC-004), 권한/오류(DEC-005), 멱등/revision(DEC-006), 안전/남용 대응(DEC-007)을 모두 Proposed로 기록했다. DEC-002는 Proposal 불변 확장과 안전 회수의 관계를 명시했다. 문서는 동일하게 “Proposed 공유 기준선”이라 부르며 OQ는 세부 검토만 남긴다. | Reviewer는 DEC ID와 FR/NFR 연결, Proposed와 OQ 용어 불일치를 확인한다. |
| R-MAJ-02 | DEC-004/006; PRODUCT_BRIEF ‘용어’·‘수명주기’; USER_FLOWS F1; REQUIREMENTS FR-02/06/12·API 최소선; ROADMAP E2E-01 | Draft는 `ACTIVE → PUBLISHED` terminal이며 `publishedPostId`를 가진다. Draft→Post는 유일하고, 이미 PUBLISHED인 Draft의 다른 멱등 키 공개도 기존 Post `200 ALREADY_PUBLISHED`만 반환한다. | E2E-01 및 Backend DB 유일 제약·조건부 갱신/경쟁 시험. |
| R-MAJ-03 | USER_FLOWS F4; REQUIREMENTS FR-11/13; ROADMAP E2E-07·Designer/Frontend 완료 조건 | F4에 접근 가능한 변경 표를 추가했다. 각 가구 이름, 변경 종류, 원본 x/y/rotation, 제안 x/y/rotation과 unchanged 요약을 Canvas 독립 텍스트로 제공한다. | 키보드·화면 낭독기로 표 탐색·값 판독·복귀를 E2E-07에서 검증한다. |
| R-MAJ-04 | DEC-004/007; PRODUCT_BRIEF P0 범위·권한 표; USER_FLOWS F1/F2/F3; REQUIREMENTS FR-07/10/15·NFR-06; ROADMAP E2E-09 | 사용자 편집 불변성과 안전 회수를 분리했다. 공개 전 고지, 작성자 withdraw, 신고/공개중단 요청, 운영자 takedown, parent→child 공개 차단, audit, rate-limit/봇 방어를 P0 게이트로 올렸다. | E2E-09와 Backend 운영 권한/429/audit 시험. OQ-05는 SLA·보존·통지 상세만 남긴다. |
