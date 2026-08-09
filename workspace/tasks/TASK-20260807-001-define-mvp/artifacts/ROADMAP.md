# MVP 실행 로드맵

## 기준선과 의존성

출시 기준선은 [REQUIREMENTS.md](REQUIREMENTS.md)의 P0(FR-01~FR-15·FR-20, NFR-01~NFR-04·NFR-06~07)과 DEC-002~008 Proposed 기준선이다. P1/P2는 MVP 출시를 막지 않는다. 성공 지표는 기능 출시를 차단하지 않는 가설이며, 분석 계약은 별도 후속 태스크로 분리한다. 이 태스크는 문서 작업이며, Reviewer 검토와 사용자 Gmail 명시 승인 전에는 `docs/` 승격·`approved`·`done` 전환을 하지 않는다.

```text
Planner Major 반영 → Reviewer 독립 검토
                      ├─ Designer UX/접근성 명세 ┐
                      └─ Backend 도메인/API 계약 ├→ 단일 소유자 계약 조정 → FE/BE 구현 → E2E → Reviewer → 사용자 승인
                                                  ┘
```

Designer와 Backend의 다음 상세 작업은 공유 영역을 동시에 수정하지 않는다. `packages/contracts/`와 `packages/domain/` 변경은 계약 조정 태스크에서 단일 소유자를 먼저 지정하고 공유 `DECISIONS.md`에 계약 결정을 기록한 후에만 시작한다.

## 작은 실행 작업

| 순서 | 작업/소유자 | 입력 | 완료 조건 |
|---:|---|---|---|
| 0 | Planner: Major 해결 추적 및 Reviewer handoff | 현재 기획 산출물, DESIGN/BACKEND 리뷰, 최신 Reviewer 재검토 | 모든 Major가 `CHANGE_REVIEW_RESOLUTION.md`에 해결 위치·근거·검증 기준과 함께 기록되고 태스크가 `agent_review` |
| 1A | Designer: F1~F5 UX·접근성 명세 | PRODUCT_BRIEF, USER_FLOWS, REQUIREMENTS | 화면 인벤토리, component state, compact/medium/wide 정보 순서, 포인터·터치·키보드·낭독기 조작표, F4 원본/제안 값 표, F5 planned/declined 결정 기록·재확인 경로, R3-A canonical wall mapping/`방 다시 열기` 확인, camera·충돌·세션/충돌/이탈·신고/회수 상태가 FR ID에 매핑됨 |
| 1B | Backend: 도메인·API·안전 계약 초안 | PRODUCT_BRIEF, REQUIREMENTS, DEC-002~008 | Draft ACTIVE→PUBLISHED/`publishedPostId` 유일성, 불변 Snapshot/Post/Proposal, Feedback header/statusRevision/event·own/effective visibility, actor×상태×행동 권한 행렬, geometry 검사, R3-A draft→canonical→snapshot wall mapping·반전 offset 변환·reopen 검증, 멱등/409/ALREADY_PUBLISHED, withdraw/takedown audit·rate-limit·429, 오류/cursor 계약이 FR ID에 매핑됨 |
| 2 | 계약 조정: 지정된 단일 소유자 | 1A, 1B | 좌표/keep-clear, 요청·오류 형식, snapshot 식별자, camera와 UI 소비 범위가 하나의 계약으로 합의. 결정은 `DECISIONS.md`, 계약 파일 변경은 단일 소유자만 수행 |
| 3A | Frontend: 편집·게시·읽기·비교·안전 UI | 1A, 2 | F1~F5 및 FR-01~FR-15·FR-20/NFR-03을 구현하고 포인터·터치·키보드·F4 낭독기 수동 점검과 컴포넌트/통합 테스트 증거를 남김 |
| 3B | Backend: API·권한·정합성·운영 안전 | 1B, 2 | FR-01~FR-12·FR-15·FR-20/NFR-01/02/04/06/07 서버 검증과 트랜잭션·권한·멱등·충돌·audit·rate-limit 테스트 증거를 남김 |
| 4 | Frontend + Backend: 통합/E2E | 3A, 3B | 아래 P0 시나리오의 정상·빈·권한·실패/복구가 재현 가능한 자동 테스트 또는 명시적 수동 테스트로 통과 |
| 5 | Reviewer: 독립 검토 | 4 | 요구사항 ID 대 증거 매핑, Blocker/Major 판정, 잔여 OQ·운영 위험을 REVIEW.md에 기록 |
| 6 | Reviewer: Gmail 승인 요청 준비 | 5 | Blocker/Major 없음, APPROVAL_EMAIL.md에 범위·DEC-007 운영 게이트/OQ-05 위험 명시, 태스크 `user_approval`. 이 단계 전에는 메일을 보내지 않음 |

## 구현 수용 시나리오

| ID | 시나리오 | 합격 조건 |
|---|---|---|
| E2E-01 | 빈 Draft 생성 → 불완전 저장 → 목록 이탈/재진입 → 유효화 → 공개 → 재공개 | 불완전 Draft는 소유자만 보존된다. 공개는 유효 조건에서 Snapshot/Post를 한 번 만들고 Draft를 PUBLISHED terminal로 전환한다. 같은 Draft/revision의 다른 Idempotency-Key 재공개도 기존 Post `ALREADY_PUBLISHED`만 반환한다. |
| E2E-02 | 문/창 경계·보호영역·가구 경계/접촉 검사 | 동일 fixture JSON에 대해 FE/BE가 같은 결과. 변 접촉은 허용, 양의 면적 충돌은 거절 |
| E2E-03 | 포인터/터치/키보드 각각으로 동일 가구 10 mm 이동·90도 회전 | 같은 정수 x/y/rotation을 저장하고 선택·충돌·live announcement가 유지 |
| E2E-04 | 동일 멱등 키 재시도, 다른 payload 재사용, 동시 Draft 저장 | 같은 요청은 같은 결과, 다른 payload는 409, revision 불일치는 서버 덮어쓰기 없이 UI 복구 경로 제공 |
| E2E-05 | 비로그인 Draft GET/쓰기, 타인 Draft, 공개/withdrawn/taken_down 대상 접근 | FR-01의 401/403/404 행렬, PUBLISHED Draft 소유자 읽기 전용, 안전 회수 객체·자식의 존재 은닉을 확인 |
| E2E-06 | 공개 Post 댓글·Proposal 생성, 세션 만료 후 복귀 | 입력이 보존되고 새 댓글/Proposal 중복이 생기지 않음 |
| E2E-07 | 유효 Proposal/동일 Proposal/손상 비교와 낭독기 비교 표 | moved/rotated/unchanged가 snapshotFurnitureId 기준으로 정확하다. 키보드·화면 낭독기로 가구 이름과 원본·제안 x/y/rotation·변경 상태를 읽고 복귀한다. 동일은 정상 `변경 없음`, 손상은 재시도/복귀 상태다. |
| E2E-08 | 320 compact와 1024 wide 비교·편집 | 320에서 가로 스크롤 없이 필수 조작 가능, compact 탭 camera 상태와 wide 나란히 camera 동기화 확인 |
| E2E-09 | 공개 확인, 작성자 withdraw, 신고, 운영자 takedown, 남용 제한 | 공개 전 고지 확인이 없으면 게시 불가. withdraw/takedown은 대상·Post 자식을 404로 숨기고 audit을 남긴다. 신고/쓰기 rate-limit·봇 방어는 안전한 429을 반환한다. |
| E2E-10 | Comment/Proposal Feedback 결정 상태 변경 | Post 작성자만 open/acknowledged/planned/declined 중 어느 상태로든 바꾸고, 공개 UI에는 `Post 작성자`·시각만 표시된다. 상태는 원본/Proposal 데이터에 영향을 주지 않으며 비작성자는 403이다. |
| E2E-11 | Feedback 멱등/경쟁/회수 정합성 | 동일 key 재시도는 같은 event ID, 같은 상태 새 key는 no-op, stale statusRevision은 409이다. 상태 변경과 Post/Feedback withdraw/takedown 경쟁은 partial success 없이 404 또는 정상 결과가 되며 own visibility/reception은 독립 보존된다. |

### R3-A 승격 fixture

| ID | 시나리오 | 합격 조건 |
|---|---|---|
| R3-FX-01 | 같은 6벽 L자 ring을 clockwise/counter-clockwise·서로 다른 시작점으로 입력 → 명시 폐합 → 문/창 배치 → 방 다시 열기/길이 수정/재폐합 → 공개·Proposal·Comparison | 폐합 전 구조 배치가 불가하다. 동형 입력은 같은 canonical geometry/hash와 `canonicalEdgeIndex + canonical 방향 기준 offset + width` anchor checksum을 만들고, 각 Snapshot 안의 `draftWallId → canonicalEdge → snapshotWallId` mapping은 보존된다. 반전 edge의 구조 offset은 `길이 - 기존 offset - 폭`으로 보존된다. 닫힌 상태의 직접 길이 수정은 거절되고 reopen chain에서만 후속 꼭짓점이 재계산된다. 삭제 anchor/dangling·방 밖 가구는 자동 이동/삭제 없이 `closed_invalid`이며, 공개·Proposal·Comparison의 wall ID/구조 위치는 불변이다. |

## 역할별 범위 경계

### Designer

- F1~F4의 default/focus/selected/disabled/loading/error/success와 partial failure 상태를 정의한다.
- 구조 요소 및 keep-clear의 시각/텍스트 표현, compact bottom sheet 또는 흐름형 패널, keyboard help를 명세한다.
- F4 변경 표의 낭독기 문구와 공개 확인·신고/공개중단 요청의 상태, focus, 오류를 명세한다.
- F5의 open/acknowledged/planned/declined 결정 기록·재확인 경로와 P1 답글·가구 앵커·알림으로의 확장 경계를 명세한다.
- Shape spike에서 벽 순차 작성·명시 폐합·canonical wall mapping·`방 다시 열기` 확인·open/invalid 복구·문창가구 종속·키보드/터치 대체 조작을 평가한다. 3D 화면은 R4-A 전에는 설계·구현 범위로 올리지 않는다.
- OQ-01의 800 mm/10 mm 기준이 사용자 단위 표시·터치 조작에서 부적합하면 대안을 제안하되, 구현 중 임의 변경하지 않는다.

### Backend Developer

- 불변 Snapshot의 자체 포함 범위와 `snapshotFurnitureId` 기반 Proposal 완전성을 계약·검증한다.
- Draft ACTIVE→PUBLISHED, `publishedPostId` 유일 제약, 재공개 `ALREADY_PUBLISHED`, revision, idempotency key/요청 해시/24시간 보관, 409 오류와 트랜잭션 경계를 정의한다.
- withdraw/takedown 권한, parent→child 404, audit, 신고/쓰기 rate-limit 및 봇 방어의 구현·운영 시험을 정의한다.
- `snapshotSchemaVersion`/tagged geometry/decoder, Feedback header/statusRevision/event와 own/effective visibility, 직교 다각형 R3-A의 canonical ring·`draftWallId → canonicalEdge → snapshotWallId` mapping·반전 offset 변환·reopen state·오목 충돌/keep-clear 계약을 별도 스파이크로 검토한다. R4-A preview profile/renderer는 2D Snapshot의 파생 projection으로만 다룬다.
- OQ-01의 geometry fixture와 OQ-02의 text counting/바이트 상한이 문서 기준선과 충돌하는 경우만 Planner에 반환한다.

### Frontend Developer

- 후속 계약 확정 전 `packages/contracts/`/`packages/domain/`를 수정하지 않는다.
- 편집기 camera는 UI 상태로, x/y/rotation은 서버 도메인 상태로 분리한다.
- Canvas 단독 조작에 의존하지 말고 가구 목록/속성 패널을 같은 편집 경로로 구현한다.

### Reviewer

- Major 해결 추적표와 DEC-002~008 Proposed 기준선이 실제 문서의 요구사항·흐름·로드맵과 일치하는지 먼저 검사한다.
- 구현 이후 E2E-01~11과 NFR-02/03/06/07의 권한·접근성·운영 안전·확장 호환성 증거를 독립 검토한다.

## 후속 릴리스 후보

| 릴리스 | 후보 | 선행 결정 |
|---|---|---|
| R1 | 공개 콘텐츠 수정/복원/일반 soft delete, Proposal version, undo/redo, 답글·가구 앵커·알림 인박스 | OQ-03·OQ-05·OQ-08의 보존·통지·운영 정책 |
| R2 | 링크 공유·초대·탐색/추천 | 권한 감사와 가시성 전이 |
| R3-A | 단일 직교 다각형 방 직접 그리기 | Shape spike: 벽 순차 작성/명시 폐합, draft→canonical→snapshot wall mapping·반전 offset·reopen 검증, 대표 구조 10개 + canonical/오목/종속 fixture, pointer/touch/keyboard 6벽 L자 과업 성공 |
| R3-B | 임의 각도·구멍·다중 방·이미지 참조 | 좌표/충돌·방 그래프 모델 재설계 |
| R4-A | 방 shell + 가구 footprint prism의 입체 배치 미리보기 | 이해 성공 80%, 2D 대비 시간, 높이 오해 10% 미만, p75 3초/30fps 중단 기준, 2D 폴백/접근성 |
| R4-B/C | 높이·가구 프록시/실제 3D 자산·3D 편집 | 자산 파이프라인, 3D 충돌, 성능·접근성·테스트 투자 |
