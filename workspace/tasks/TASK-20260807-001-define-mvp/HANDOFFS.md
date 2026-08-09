# Handoffs

## 2026-08-07: Planner → Designer

- Status: Ready for review
- Goal: F1~F4의 MVP 사용자 흐름을 화면, 상호작용, 접근성 명세로 검토·구체화한다.
- Inputs: `artifacts/PRODUCT_BRIEF.md`, `artifacts/USER_FLOWS.md`, `artifacts/REQUIREMENTS.md`, `artifacts/ROADMAP.md`; DEC-002(원본 보존 파생 제안).
- Changed artifacts: Planner가 위 4개 승인 전 기획 문서와 태스크 상태를 작성했다. Figma 파일은 생성·수정하지 않았다.
- Verification: Planner 자체 점검에서 MVP/후속 범위 분리, F1~F4의 정상·빈·오류·권한 상태, FR-01~FR-13/NFR-01~NFR-04 수용 기준, OQ-01~OQ-05를 확인했다.
- Known constraints: 구조는 직사각형 방·문/창만, 제안은 위치·90도 회전만 변경, 3D·이미지·실시간 협업·링크 공유는 MVP 제외다. OQ-01~OQ-04는 공유 결정 확정 전 권고안이다.
- Completion condition: 아래 항목을 검토해 `workspace/tasks/TASK-20260807-001-define-mvp/HANDOFFS.md`에 이견/보완안과 영향 요구사항 ID를 남긴다. 이견이 없으면 ‘Designer reviewed — no blocking ambiguity’라고 기록한다.
  - F1 구조/가구/배치 편집의 필수 화면 상태와 오류 피드백이 충분한가?
  - F2 가이드 댓글과 F3 제안의 읽기/쓰기 권한 경계가 화면에서 명확한가?
  - F4 비교의 작은 화면 대체 흐름과 키보드·보조기술 기준이 구현 가능한가?
  - OQ-01~OQ-04에 UX상 반대 또는 더 안전한 대안이 있는가?
- Next action: Designer 검토 완료 후 Planner가 Backend 의견과 합쳐 필요 결정을 조정하고 Reviewer handoff 여부를 판단한다.

## 2026-08-07: Planner → Backend Developer

- Status: Ready for review
- Goal: MVP의 도메인 불변식, 권한, 저장·조회 경계가 API/저장 모델로 구현 가능한지 검토한다.
- Inputs: `artifacts/PRODUCT_BRIEF.md`, `artifacts/USER_FLOWS.md`, `artifacts/REQUIREMENTS.md`, `artifacts/ROADMAP.md`; DEC-002(원본 보존 파생 제안).
- Changed artifacts: Planner가 위 4개 승인 전 기획 문서와 태스크 상태를 작성했다. 공유 계약·도메인 파일은 변경하지 않았다.
- Verification: Planner 자체 점검에서 원본 스냅샷 불변, 파생 제안 제약, 서버 유효성 검사, 공개/초안 소유권, 비교 정합성의 수용 기준을 명시했다.
- Known constraints: 좌표는 정수 mm/좌상단 원점/오른쪽 x·아래 y/시계방향 회전 권고다. 구조는 직사각형 방, 문/창 0~4개, 가구 1~20개다. OQ-01~OQ-04는 확정 전이며 코드/공유 계약 수정 권한은 이 handoff에 포함되지 않는다.
- Completion condition: 아래 항목을 검토해 이 파일에 이견/보완안과 영향 요구사항 ID를 남긴다. 이견이 없으면 ‘Backend reviewed — no blocking ambiguity’라고 기록한다.
  - FR-05, FR-09~FR-11의 스냅샷·파생 불변 조건을 서버에서 강제할 수 있는가?
  - FR-01, FR-06~FR-10, NFR-02의 권한/미발견 응답 정책이 충분한가?
  - FR-12의 중복 요청 방지와 저장 충돌 검출이 API 계약으로 표현 가능한가?
  - OQ-01 치수 한계와 OQ-02 본문 길이의 안전한 값을 제안할 수 있는가?
- Next action: Backend 검토 완료 후 Planner가 Designer 의견과 합쳐 `DECISIONS.md` 기록 대상과 후속 계약 태스크의 단일 파일 소유자를 확정한다.

## 2026-08-07: Planner → Reviewer

- Status: Changes requested (Reviewer Major 4; superseded by the re-review handoff below)
- Goal: Designer·Backend 협업 리뷰의 Major 해결이 제품 기준선 전체에 일관되게 반영됐는지 독립 검토한다.
- Inputs: `artifacts/DESIGN_REVIEW.md`, `artifacts/BACKEND_REVIEW.md`, `artifacts/REVIEW_RESOLUTION.md`, `artifacts/PRODUCT_BRIEF.md`, `artifacts/USER_FLOWS.md`, `artifacts/REQUIREMENTS.md`, `artifacts/ROADMAP.md`; DEC-002.
- Changed artifacts: Planner가 공개 콘텐츠 P0 불변, 불완전 Draft 저장/재진입, 구조·좌표·입력·반응형 계약, 권한/멱등/revision/snapshot 기준선을 반영했다. 리뷰 원본은 수정하지 않았다.
- Verification: `REVIEW_RESOLUTION.md`가 D-MAJ-01~07 및 BE-MAJ-01~06 전부에 해결 위치·근거·검증 항목을 매핑한다. P0 요구사항은 FR-01~FR-14, NFR-01~NFR-04로 재정렬됐다.
- Known constraints: OQ-01의 800 mm 보호영역·10 mm snap과 OQ-02 텍스트 계수는 보수적 구현 기준선이며 공유 결정 전이다. OQ-03 공개 콘텐츠 수명주기와 OQ-05 운영 정책은 P1/출시 전 확인 사항이다. docs 승격·Gmail 발송·approved/done 전환은 금지된다.
- Completion condition: Reviewer가 해결 위치가 실제 요구사항/흐름/로드맵에 존재하는지, P0 불변 모델·권한 행렬·멱등/revision·접근성/반응형 수용 기준이 서로 모순되지 않는지 검사해 `REVIEW.md`에 Blocker/Major 판정을 남긴다.
- Next action: Blocker/Major가 없을 때만 Reviewer가 `user_approval` 전환과 승인 요청 준비 여부를 판단한다. 발견 시 Planner에 `changes_requested`로 반환한다.

## 2026-08-07: Planner → Reviewer (re-review)

- Status: Ready for review
- Goal: Reviewer Major R-MAJ-01~04가 공유 결정, Draft 유일성, F4 비시각 비교, 공개 콘텐츠 안전 게이트까지 일관되게 해결됐는지 재검토한다.
- Inputs: `REVIEW.md`(읽기 전용), `artifacts/REVIEW_RESOLUTION.md`, `artifacts/PRODUCT_BRIEF.md`, `artifacts/USER_FLOWS.md`, `artifacts/REQUIREMENTS.md`, `artifacts/ROADMAP.md`, 공유 `workspace/shared/DECISIONS.md` DEC-002~007.
- Changed artifacts: Planner가 DEC-003~007 Proposed 결정을 공유 로그에 추가하고 DEC-002 확장을 명시했다. Draft `ACTIVE → PUBLISHED`, Draft당 Post 유일성/`ALREADY_PUBLISHED`, F4 접근 가능한 원본·제안 값 표, withdraw/report/takedown/audit/rate-limit P0 게이트와 E2E-09를 추가했다.
- Verification: `REVIEW_RESOLUTION.md`의 R-MAJ-01~04 표가 각 해결 위치, 근거, E2E 또는 계약 검증을 매핑한다. REVIEW.md는 수정하지 않았다.
- Known constraints: DEC-002~007은 사용자 승인 전 `Proposed`다. OQ는 구현 기준선의 재결정이 아니라 UI 표시, P1 복원/보존, 운영 SLA 같은 상세만 남긴다. 안전 회수는 내용 편집이 아닌 terminal 가시성 상태다.
- Completion condition: Reviewer가 (1) Proposed/OQ 용어 및 DEC↔FR 연결, (2) 다른 키 재공개와 Draft 상태·유일성, (3) 키보드/낭독기 F4 값 판독 시나리오, (4) 공개 확인·신고·withdraw/takedown·audit·429 테스트 게이트를 검토해 REVIEW.md에 Blocker/Major 판정을 기록한다.
- Next action: Blocker/Major가 없을 때만 `user_approval` 및 Gmail 승인 요청 준비를 판단한다. 사용자 명시 승인 전 docs 승격/approved/done/Gmail 발송은 금지다.

## 2026-08-07: Planner → Designer (user-change review)

- Status: Ready for review
- Goal: 사용자의 비직사각형 구조·3D·커뮤니케이션 구조 질문에 대한 UX 범위와 단계가 실제로 설계 가능한지 검토한다.
- Inputs: `APPROVAL.md`(읽기 전용), `artifacts/USER_CHANGE_RESPONSE.md`, `artifacts/PRODUCT_BRIEF.md`, `artifacts/USER_FLOWS.md`, `artifacts/REQUIREMENTS.md`, `artifacts/ROADMAP.md`, DEC-008.
- Changed artifacts: Core MVP는 직사각형 방을 유지하고 R3-A 단일 직교 다각형 Shape spike, R4-A 읽기 전용 3D 프리뷰, P0 Feedback 상태를 추가했다.
- Verification: FR-20/21/22, NFR-07, F5, R3-A/R4-A, OQ-06~08이 제품 문서와 사용자 답변에 연결됐다.
- Known constraints: Shape spike는 최대 12벽·90도·구멍/대각선/다중 방 없음이다. 3D는 MVP 편집 기능이 아니며 단일 P0 Feedback 상태는 답글/알림을 대체하지 않는다.
- Completion condition: Designer가 (1) 직교 벽 입력과 오류/키보드·터치 흐름, (2) 3D 프리뷰의 2D 폴백·접근성, (3) Feedback 상태/답글·알림 확장 UX의 모순 여부를 기록한다. 이견 없으면 `Designer user-change review — no blocking ambiguity`를 남긴다.
- Next action: Planner가 Backend 검토와 합쳐 필요 변경을 반영하고 Reviewer 재검토 여부를 판단한다.

## 2026-08-07: Planner → Backend Developer (user-change review)

- Status: Ready for review
- Goal: R3-A 비직사각형 geometry, R4-A 3D 확장 호환성, Feedback 상태의 도메인/권한이 구현 가능한지 검토한다.
- Inputs: `APPROVAL.md`(읽기 전용), `artifacts/USER_CHANGE_RESPONSE.md`, `artifacts/PRODUCT_BRIEF.md`, `artifacts/USER_FLOWS.md`, `artifacts/REQUIREMENTS.md`, `artifacts/ROADMAP.md`, DEC-008.
- Changed artifacts: `geometryVersion` 기반 2D 호환성, 단일 직교 다각형의 단계 제한, 불변 Comment/Proposal 위의 Feedback 상태, 답글/알림 P1 분리를 기준선으로 추가했다.
- Verification: FR-20/21/22, NFR-07, R3-A/R4-A의 완료 조건이 변경 불변성·기존 Snapshot 호환성과 충돌하지 않도록 명시했다.
- Known constraints: 다각형은 P1/R3-A 스파이크이며 현재 P0 API/계약 파일을 바꾸는 권한은 없다. 3D 자산·렌더러는 R4-A 이전 범위 밖이다.
- Completion condition: Backend가 (1) 단순 직교 다각형/벽 세그먼트·문창·충돌의 계약 경계, (2) geometryVersion 및 3D 파생 보기의 Snapshot 불변성, (3) Feedback 상태 권한·audit·목록 정합성을 검토한다. 이견 없으면 `Backend user-change review — no blocking ambiguity`를 남긴다.
- Next action: Planner가 Designer 의견과 함께 필요 결정을 `DECISIONS.md`에 조정하고 Reviewer 재검토를 요청한다.

## 2026-08-07: Planner → Reviewer (user-change Major re-review)

- Status: Ready for review
- Goal: Designer 변경 Major 6개와 Backend 변경 Major 5개가 사용자 수정 요청의 제품 판단·공유 결정·요구사항·흐름·로드맵에 일관되게 반영됐는지 확인한다.
- Inputs: `DESIGN_CHANGE_REVIEW.md`, `BACKEND_CHANGE_REVIEW.md`, `artifacts/CHANGE_REVIEW_RESOLUTION.md`, `artifacts/USER_CHANGE_RESPONSE.md`, `artifacts/PRODUCT_BRIEF.md`, `artifacts/USER_FLOWS.md`, `artifacts/REQUIREMENTS.md`, `artifacts/ROADMAP.md`, DEC-008.
- Changed artifacts: Planner가 R3-A 벽 순차 작성/명시 폐합/정규형·오목 충돌·종속 복구, R4-A shell+가구 prism 범위·가치/오해/성능 중단 기준, Feedback planned/declined·revision/idempotency/audit/visibility·재확인 경계를 반영했다.
- Verification: `CHANGE_REVIEW_RESOLUTION.md`가 DCR-MAJ-01~06 및 BCR-MAJ-01~05 전부에 해결 위치·근거·E2E/fixture 검증을 연결한다. R3-A/R4-A는 후속 승격 게이트이며 Core MVP P0 범위를 늘리지 않는다.
- Known constraints: P0 Feedback은 결과 기록과 안정 URL 재확인만 제공하며 알림/전달 완료는 P1이다. R4-A는 실제 높이·안전 판단을 하지 않는 파생 미리보기다. 모든 DEC는 사용자 승인 전 Proposed 상태다.
- Completion condition: Reviewer가 (1) R3-A 작성/복구/정규형/종속 데이터, (2) R4-A 객체 범위·고지·가치/성능 폴백, (3) Feedback 상태 전이·멱등·audit·own/effective visibility·P0 커뮤니케이션 표현을 대조해 Blocker/Major 판정을 `REVIEW.md`에 남긴다.
- Next action: Blocker/Major가 없을 때만 새 Gmail 승인 요청을 같은 스레드에 준비할 수 있다. 사용자 승인 전 Gmail 발송·docs 승격·approved/done 전환은 금지다.

## 2026-08-07: Planner → Reviewer (UC-MAJ-01 re-review)

- Status: Ready for review
- Goal: 최신 사용자 변경 재검토의 UC-MAJ-01, 즉 R3-A canonicalization 뒤 문/창 anchor와 폐합 뒤 벽 편집의 재현성 문제를 독립 검토한다.
- Inputs: `REVIEW.md`(읽기 전용), `artifacts/CHANGE_REVIEW_RESOLUTION.md`, `artifacts/USER_CHANGE_RESPONSE.md`, `artifacts/PRODUCT_BRIEF.md`, `artifacts/USER_FLOWS.md`, `artifacts/REQUIREMENTS.md`, `artifacts/ROADMAP.md`, 공유 `workspace/shared/DECISIONS.md` DEC-008.
- Changed artifacts: Planner가 `draftWallId → canonicalEdgeIndex/canonicalDirection → snapshotWallId` mapping, canonical 방향 확정 전 구조 배치 금지, 반전 edge의 `newOffset = wallLength - oldOffset - width` 원자 변환, 닫힌 ring의 단일 길이 수정 금지와 `방 다시 열기 → drawing_open_chain → 재폐합` 경로를 동기화했다.
- Verification: `CHANGE_REVIEW_RESOLUTION.md`의 UC-MAJ-01 행과 ROADMAP `R3-FX-01`이 clockwise/counter-clockwise·다른 시작점, 문/창 offset, reopen 길이 수정, dangling/가구 재검사, publish→Proposal→Comparison 불변성을 검증한다. 문서 태스크이므로 제품 코드는 실행하지 않았다.
- Known constraints: R3-A는 Core MVP가 아닌 후속 승격 게이트다. 구조 요소가 없는 정상 R3-A 작성은 canonical 방향 확정 뒤에 시작하므로 반전 offset 식은 import/재폐합 예외의 보존 규칙이다. 모든 DEC는 사용자 승인 전 Proposed이며 `REVIEW.md`/`APPROVAL.md` 수정, Gmail 발송, `docs/` 승격은 수행하지 않았다.
- Completion condition: Reviewer가 (1) wall ID가 순번/좌표 hash로 재생성되지 않는지, (2) 반전 offset과 범위/keep-clear 실패가 결정적인지, (3) 닫힌 상태 길이 수정 금지와 reopen state/종속 레코드 처리의 모순이 없는지, (4) R3-FX-01이 공개 후 wall anchor 불변을 증명하는지 검토해 `REVIEW.md`에 Blocker/Major 판정을 남긴다.
- Next action: Blocker/Major가 없을 때만 Reviewer가 `user_approval` 전환 및 Gmail 승인 요청 준비 여부를 판단한다. 사용자 명시 승인 전 Gmail 발송·docs 승격·approved/done 전환은 금지다.
