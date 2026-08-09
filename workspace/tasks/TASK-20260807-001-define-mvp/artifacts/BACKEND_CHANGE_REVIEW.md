# Backend 사용자 변경 반영 재검토

- 대상 태스크: `TASK-20260807-001-define-mvp`
- 검토 역할: Backend Developer
- 검토일: 2026-08-07
- 입력: `USER_CHANGE_RESPONSE.md`, 최신 `PRODUCT_BRIEF.md`, `USER_FLOWS.md`, `REQUIREMENTS.md`, `ROADMAP.md`, 공유 `DECISIONS.md`의 DEC-008
- 결론: **Changes requested — Core MVP와 단계 분리는 타당하나 P0 Feedback/가시성 계약과 R3/R4 범위의 Major 5건을 명확히 해야 함**
- 집계: Blocker 0, Major 5, Minor 4, Suggestion 3

## 총평

Core MVP를 단일 직사각형 2D로 유지하고, 최대 12벽의 단일 직교 다각형을 R3-A Shape spike 뒤로, 읽기 전용 3D를 R4-A로 분리한 판단은 Backend 관점에서 타당하다. 12벽·가구 20개 범위의 직교 기하 검증은 정확한 정수 연산으로 충분히 구현 가능하며 성능 위험은 작다. 위험은 계산량보다 다각형 정규형, 오목부에서의 포함/keep-clear, 벽 식별자 수명주기를 FE/BE가 다르게 해석할 가능성에 있다.

`geometryVersion`을 불변 Snapshot에 처음부터 넣는 것도 올바른 방향이다. 단, 숫자 필드만 추가해서는 v1/v2 역직렬화와 읽기 전용 3D 파생 규칙을 보장하지 못한다. 버전별 tagged geometry와 변환 adapter가 필요하다.

Post 중심의 Comment/Proposal 구조에 수신 상태를 추가하면 상담 루프는 보완된다. 그러나 새 P0 쓰기인 Feedback 상태 변경이 DEC-006의 멱등·동시성 범위에 없고, 상태 전이와 관계 정합성도 아직 결정되지 않았다. 이 두 항목은 Core MVP 계약 착수 전에 보완해야 한다.

## Blocker

없음. 제안된 단계와 기술 방향으로 구현할 수 있으며, 현재 발견 사항은 계약 선택과 문서 정합성 문제다.

## Major

### BCR-MAJ-01 — Feedback 상태의 의미와 허용 전이가 P0 제품 계약으로 닫히지 않았다

- 영향: DEC-008, FR-20, F5, `PRODUCT_BRIEF.md`의 P0/제외 범위
- 근거:
  - Feedback의 초기 상태가 `open`이고 Post 작성자가 `acknowledged`/`adopted`를 선택한다고 되어 있지만, `adopted → acknowledged`, `acknowledged → open` 같은 정정이 가능한지와 같은 상태 재요청의 의미가 없다.
  - `PRODUCT_BRIEF.md`는 P0에 Feedback `adopted`를 포함하면서 제외 범위에는 여전히 “제안 채택”을 적고 있다.
  - 한 Post에서 여러 Comment/Proposal을 동시에 `adopted`할 수 있는지도 명시되지 않았다.
- 영향: API 상태 머신, UI 제어, 감사 이벤트와 분석 값이 서로 달라질 수 있다. 특히 잘못 누른 adopted를 되돌릴 수 있는지는 Backend가 임의로 정할 제품 정책이 아니다.
- 구체적 수정안:
  1. P0의 Feedback 상태는 콘텐츠 내용이 아니라 Post 작성자의 **가변 수신 메타데이터**라고 명시한다.
  2. 권고 상태 전이는 public인 Feedback에 대해 Post 작성자가 `open | acknowledged | adopted` 중 어느 값으로든 다시 설정할 수 있게 한다. 실수 정정을 허용하되 모든 변경 이력을 보존한다. 같은 현재 값을 다시 설정하면 성공 no-op이다.
  3. 한 Post에서 adopted 개수는 제한하지 않는다. Comment의 adopted는 “조언을 반영할 의향”, Proposal의 adopted는 “이 배치안을 반영할 의향”이며 둘 다 자동 적용·새 Draft 생성·원본 변경을 일으키지 않는다고 명시한다.
  4. 제외 범위의 “제안 채택”은 “Proposal 자동 적용·채택 Proposal에서 Draft 자동 생성”으로 바꿔 P0 상태 표기와 충돌을 제거한다.
  5. Feedback 또는 부모 Post가 effective public이 아니면 상태 읽기/변경도 404이고, 공개 상태인 Feedback의 비작성자 변경은 403으로 통일한다.
- 완료 조건: 상태 전이표, 동일 상태 재요청, 다중 adopted, 회수된 콘텐츠의 동작이 FR-20/F5/DEC-008에서 같은 의미를 가진다.

### BCR-MAJ-02 — Feedback 상태 생성·변경이 관계 무결성, 멱등성, 낙관적 동시성 계약에 포함되지 않았다

- 영향: FR-12, FR-15, FR-20, NFR-02, NFR-04, E2E-10, DEC-006~008
- 근거: DEC-006과 FR-12는 Draft 및 Comment/Proposal **생성**만 멱등 대상으로 열거한다. Feedback 상태 변경에는 `Idempotency-Key`, revision, 중복 audit 방지, Post 회수와 동시에 실행될 때의 결과가 없다.
- 영향: 네트워크 재시도로 상태 audit이 중복되고, 두 탭의 변경이 마지막 쓰기로 덮어써질 수 있다. Comment/Proposal은 생성됐지만 기본 Feedback 상태가 누락되는 부분 성공도 가능하다.
- 구체적 수정안:
  1. 공통 `Feedback` 헤더를 두는 모델을 권고한다: `id`, `postId`, `authorId`, `kind(COMMENT|PROPOSAL)`, `receptionStatus`, `statusRevision`, `statusChangedAt`, `statusChangedBy`. Comment 본문과 Proposal 배치/설명은 이 헤더를 1:1로 참조한다. FK를 강제할 수 없는 임의 `(targetType,targetId)` polymorphic 참조는 피한다.
  2. Comment/Proposal 생성 트랜잭션이 대응 Feedback 헤더와 기본 `open`, 콘텐츠 본문, 멱등 결과를 모두 만들거나 모두 롤백하게 한다. Proposal은 추가로 같은 Post의 `layoutSnapshotId`와 동일한 base ID를 검사한다.
  3. 상태 변경은 원하는 최종 상태를 보내는 idempotent `PUT` 의미로 두고 `expectedStatusRevision`을 요구한다. revision 불일치는 `409 FEEDBACK_REVISION_CONFLICT`이며 기존 상태를 바꾸지 않는다.
  4. 상태 명령도 `(principalUserId, operation, Idempotency-Key)` 계약에 포함한다. 같은 키·같은 요청은 최초 결과와 audit event ID를 재응답하고, 다른 payload는 기존 규칙대로 409다. 동일 현재 상태에 새 키가 오면 no-op 결과를 반환하고 새 “상태 변경” audit을 만들지 않는다.
  5. 현재 상태와 함께 append-only `FeedbackStatusEvent(feedbackId, from, to, actorId, occurredAt, revision, requestId)`를 같은 트랜잭션에서 기록한다.
  6. 상태 UPDATE는 DB에서 Post 작성자, 부모 Post public, Feedback 자체 public, expected revision을 한 번에 조건 검사한다. Post/Feedback withdraw 또는 takedown과 경쟁하면 먼저 커밋된 상태를 기준으로 뒤 명령이 404 또는 정상 결과가 되게 하고 부분 성공을 허용하지 않는다.
  7. E2E-10에 같은 키 재시도, 같은 키 다른 상태, 두 탭 revision 경쟁, 상태 변경과 Post/Feedback 회수 경쟁을 추가한다.
- 완료 조건: Comment/Proposal 생성 후 Feedback 누락이 불가능하고, 상태 재시도·경쟁에서 current state와 audit가 정확히 한 번 일치한다.

### BCR-MAJ-03 — `geometryVersion`만으로는 v1→v2 호환을 보장할 수 없고 R4-A의 가구 범위도 문서 간 다르다

- 영향: DEC-008, FR-21, FR-22, NFR-07, `PRODUCT_BRIEF.md` R4-A/B
- 근거:
  - `PRODUCT_BRIEF.md`는 R4-A를 2D 방 벽 extrusion으로, 가구 박스 프록시는 R4-B로 둔다.
  - FR-22는 R4-A 도입 시 벽과 **가구 프록시**가 같은 x/y/yaw를 표현해야 한다고 요구한다.
  - Snapshot에 숫자 `geometryVersion`이 있다는 사실 외에 버전별 payload 판별, 알 수 없는 버전 처리, Draft 단계의 버전, 구버전 adapter가 없다.
- 영향: R4-A가 방만 보이는 기능인지 가구 배치까지 보이는 기능인지 결정할 수 없다. v2 필드를 v1 serializer가 무시하거나, 새 validator가 과거 v1 Snapshot을 재해석해 비교 결과가 달라질 수 있다.
- 구체적 수정안:
  1. geometry를 tagged union으로 정의한다. 예: `geometry: { version: 1, kind: "RECTANGLE", widthMm, depthMm }`; R3-A 후보는 `{ version: 2, kind: "ORTHOGONAL_POLYGON", vertices }`다. version-kind 불일치는 저장을 거절한다.
  2. Draft에도 geometry version/kind를 두고 공개 시 그대로 Snapshot에 고정한다. 기존 Draft/Snapshot을 제자리에서 v2로 변환하지 말고 명시적 “새 Draft로 변환” 작업이 생길 때만 migration adapter를 사용한다.
  3. 읽기·검증·비교는 version별 decoder를 유지한다. v1 rectangle은 공통 canonical boundary ring으로 변환한 뒤 이후 렌더러에 전달하되 원본 Snapshot JSON을 수정하지 않는다. 서버가 알 수 없는 version은 손상으로 오인하지 않고 안전한 `UNSUPPORTED_GEOMETRY_VERSION`으로 관측하며 공개 배포는 지원 중인 과거 decoder를 제거하지 않는다.
  4. R4-A 범위는 **기본 높이의 방 shell + 고정 기본 높이의 가구 footprint prism**으로 통일할 것을 권고한다. 그래야 배치 상담용 3D 가치가 있다. 실제 가구별 높이·형상·자산과 문/창 wall opening은 R4-B/C로 둔다. R4-A의 문/창은 2D keep-clear를 바닥 표시로만 표현할 수 있다.
  5. 3D는 Snapshot에 데이터를 역기록하지 않는 파생 projection이어야 한다. 2D mm/y-down/시계방향 회전을 3D 축·단위·yaw로 바꾸는 mapping과 기본 벽/가구 높이는 R4-A의 별도 versioned preview profile로 관리한다.
- 완료 조건: v1 Snapshot fixture가 v2 도입 뒤에도 같은 2D/비교 결과를 내고, R4-A 화면에 어떤 방·가구·문/창 표현이 들어가는지가 모든 문서에서 일치한다.

### BCR-MAJ-04 — 최대 12벽 직교 다각형은 구현 가능하지만 R3-A 계약이 아직 정규화·검증 가능하지 않다

- 영향: DEC-008, FR-21, NFR-01, OQ-06
- 범위 판정: 이 finding은 R3-A 승격 준비의 Major다. R3-A가 명시적으로 spike 뒤 P1에 남아 있는 동안 Core MVP 구현 자체의 Blocker는 아니다.
- 누락된 계약:
  - 벽 수의 최소값, vertex 순서/첫 점, 마지막 점 반복 여부, 0 길이·연속 공선 벽·180도 되돌아가기 처리
  - 자기 교차뿐 아니라 비인접 벽의 점 접촉, 반복 vertex, 폭/깊이·면적·최소 벽 길이 범위
  - 오목 다각형에서 가구 사각형 전체 포함과 wall keep-clear가 외곽 밖으로 나갈 때의 처리
  - 벽 편집 뒤 문/창이 참조하는 wall ID의 수명
- 구체적 수정안:
  1. v2 ring은 마지막 점을 반복하지 않는 `vertices[4..12]`로 저장한다. 직교 단순 폐합 ring은 벽 수가 짝수여야 하며, 각 연속 edge는 정확히 x 또는 y 하나만 달라야 한다.
  2. 0 길이 edge, 연속 공선 edge, 즉시 180도 역행, 중복 vertex, 비인접 edge의 교차 또는 접촉을 모두 거절한다. hole은 단일 ring 형식 자체로 표현하지 못하게 한다.
  3. 화면 좌표 기준 시계방향 winding으로 통일하고 `minX=minY=0`으로 평행 이동한다. 첫 vertex는 `y` 후 `x`가 가장 작은 점으로 회전해 같은 shape가 같은 canonical JSON/hash를 갖게 한다. 입력 순서가 달라도 서버가 canonical form을 반환하도록 한다.
  4. bounding box 폭·깊이는 각각 1,000~20,000 mm, wall segment는 권고상 최소 100 mm, 면적은 양수로 제한한다. 계산은 64비트 정수로 한다.
  5. 가구는 네 꼭짓점 포함 검사만 하지 않는다. 축 정렬 가구 사각형의 내부가 room polygon 밖과 양의 면적으로 교차하지 않는지를 검사하고, 방 경계 접촉은 v1과 같이 허용한다. 최대 12벽·가구 20개에서 edge 교차/포함 검사의 `O(walls² + furniture×walls)` 비용은 충분히 작다.
  6. wall은 Snapshot 내부의 안정된 `snapshotWallId`를 가진다. 구조 요소는 이 ID와 wall-local `offsetMm/widthMm`을 참조한다. Draft에서 벽 편집으로 참조 edge가 사라지면 문/창을 암묵 이동하지 말고 dangling 구조 요소 오류를 내고 사용자가 재부착하게 한다.
  7. keep-clear는 canonical winding으로 계산한 inward normal 방향으로 800 mm extrude한 뒤 room polygon과 교집합한 영역으로 정의한다. 오목 모서리 밖 부분은 충돌 영역이 아니다. 구조 요소끼리의 중첩도 clipping된 영역 기준으로 검사한다.
- 완료 조건: 위 정규형과 유효/무효 fixture를 FE/BE가 동일하게 통과하고, publish→Proposal→Comparison에서 geometry와 wall ID가 바뀌지 않는다.

### BCR-MAJ-05 — 콘텐츠 안전 가시성과 Feedback 수신 상태가 독립 상태 축으로 정의되지 않았다

- 영향: DEC-004, DEC-007~008, FR-07, FR-10, FR-15, FR-20, NFR-06
- 근거:
  - Post/Comment/Proposal은 작성자 `withdrawn` 또는 운영자 `taken_down`이라는 terminal 상태를 가진다.
  - Feedback에는 별도의 `open/acknowledged/adopted` 상태가 생겼지만 두 상태 축의 저장 위치와 우선순위가 없다.
  - 작성자가 먼저 withdraw한 콘텐츠를 운영자가 나중에 takedown해야 할 때 terminal enum을 덮어쓸지, moderation 근거만 추가할지 정해지지 않았다.
  - withdraw/takedown/신고 명령은 audit을 만들지만 DEC-006 멱등 명령 목록에 없다.
- 영향: `adopted + withdrawn` 같은 유효한 내부 상태를 한 enum으로 표현할 수 없거나, 운영 집행이 작성자 회수 이력을 덮어쓸 수 있다. 재시도는 중복 신고/audit을 만들 수 있다.
- 구체적 수정안:
  1. `receptionStatus(open|acknowledged|adopted)`와 콘텐츠의 own visibility를 별도 컬럼/aggregate로 둔다. 수신 상태는 가시성에 영향을 주지 않는다.
  2. 단일 terminal visibility enum보다 독립적인 `authorWithdrawnAt/By/Reason`과 `moderationTakenDownAt/By/Reason` 기록을 권고한다. 둘 다 P0에서는 복원 불가지만 함께 존재할 수 있고, 외부 표시가 필요하면 takedown을 우선한다.
  3. `effectivePublic = parentPostEffectivePublic && ownAuthorWithdrawal 없음 && ownModerationTakedown 없음`으로 정의한다. Post 회수는 자식 row의 own visibility/reception 상태를 바꾸지 않는다.
  4. withdraw는 해당 Post/Comment/Proposal 작성자만, takedown은 분리된 운영자 principal만 실행한다. Post 작성자는 타인의 자식 Feedback을 withdraw할 수 없고 신고만 가능하다. 부모 Post 회수로 자식은 결과적으로 숨겨진다.
  5. withdraw/takedown/신고 생성도 operation별 Idempotency-Key를 적용한다. 같은 명령 재시도는 최초 audit/report ID를 반환하고 중복 이벤트를 만들지 않는다. 이미 같은 actor action이 적용된 대상에 새 키가 오면 현재 결과의 성공 no-op으로 처리할지 409로 처리할지 정하고, 권고는 안전 회수 특성상 성공 no-op이다.
  6. 작성자 withdraw와 운영자 takedown 경쟁은 각자의 독립 기록을 원자적으로 남길 수 있게 한다. 어느 순서든 public API는 404이며 두 감사 사유가 모두 보존되어야 한다.
  7. E2E-09에 동일 키 회수/신고 재시도, 다른 키 동일 회수, withdraw↔takedown 경쟁, 부모 회수 후 자식 own 상태 불변을 추가한다.
- 완료 조건: Post/Comment/Proposal 각각에 대해 reception, own visibility, inherited visibility, actor 권한, audit 및 멱등 결과를 독립적으로 설명할 수 있다.

## Minor

### BCR-MIN-01 — `geometryVersion`과 전체 Snapshot schema version을 분리해야 한다

- 영향: NFR-07
- 수정안: `geometryVersion`은 방 외곽 표현만 판별하고, 구조 요소·가구·배치 envelope 변경은 별도 `snapshotSchemaVersion`으로 관리한다. geometry와 무관한 필드를 추가할 때 version 의미가 오염되는 것을 막는다. 두 버전 모두 Snapshot hash와 멱등 요청 hash에 포함한다.

### BCR-MIN-02 — 3D 파생 결과의 기본값과 캐시도 버전이 필요하다

- 영향: FR-22, NFR-07
- 수정안: 기본 벽 높이, 기본 가구 prism 높이, 축/단위 변환을 `previewProfileVersion`으로 고정한다. 파생 mesh를 캐시한다면 `(snapshotId, geometryVersion, previewProfileVersion, rendererVersion)`을 키로 사용한다. profile 변경은 Snapshot 변경이나 새 Proposal로 취급하지 않는다.

### BCR-MIN-03 — 부모 회수의 “자식 연쇄”가 자식 상태 변경인지 effective visibility인지 명확하지 않다

- 영향: FR-07, FR-15, FR-20, 데이터/API 최소선 6
- 수정안: Post가 회수될 때 모든 자식 row를 `withdrawn`으로 덮어쓰지 않는다. 자식의 자체 visibility와 reception status는 보존하고 `effectivePublic = post.public && child.public` 규칙으로 조회·상태 변경을 차단한다. 부모 audit에는 영향받은 자식 개수와 정책 버전을 기록하되 대량 자식 갱신을 원자성 조건으로 만들지 않는다. 이는 원래 자식 작성자의 회수 사유와 부모 회수를 혼동하지 않게 한다.

### BCR-MIN-04 — Shape spike의 “대표 구조 10개”만으로 검증 정확도를 판단하기 어렵다

- 영향: FR-21, OQ-06
- 수정안: 10개 실제 구조는 UX 성공 검증에 사용하되, Backend fixture에는 최소/최대 벽, L/U/계단형 오목부, 자기 교차, vertex 접촉, 공선/역행, 100/800 mm 경계, 문/창의 오목 모서리, 가구가 notch를 가로지르는 경우를 추가한다. canonicalization의 property/fuzz test와 FE/BE golden fixture checksum도 R3-A 승격 조건에 둔다.

## Suggestion

### BCR-SUG-01 — 버전별 geometry를 공통 읽기 모델로 변환한다

서버의 저장 decoder는 v1/v2를 각각 유지하되, 충돌·비교·3D에는 `CanonicalRoomBoundary(vertices, walls, bounds)` adapter만 노출하면 버전 분기가 도메인 전체로 퍼지는 것을 막을 수 있다. canonical output에 해시를 두면 FE/BE fixture 불일치 탐지도 쉬워진다.

### BCR-SUG-02 — Feedback은 콘텐츠와 수신 상태를 API에서도 분리한다

Post 상세의 Comment/Proposal 응답에는 현재 `receptionStatus`와 `statusRevision`을 포함하되, 콘텐츠 생성 endpoint와 상태 endpoint는 분리하는 편이 좋다. 예시는 `PUT /posts/{postId}/feedback/{feedbackId}/status`이며 최종 URL은 후속 계약 태스크에서 정한다. Proposal 비교는 reception status와 무관하게 동일한 불변 데이터를 사용한다.

### BCR-SUG-03 — 멱등 보관 기간과 생성 리소스의 중복 보장 범위를 맞춘다

현재 “최소 24시간” 뒤 같은 생성 키가 재사용되면 Comment/Proposal 중복을 완전히 막는다는 FR-12 문구와 충돌할 수 있다. 강한 보장이 필요하면 생성 리소스에 `clientOperationId` 유일값을 수명 동안 보존하고, 24시간은 전체 응답 캐시 보관 기간으로만 사용한다. 그렇지 않으면 중복 방지 보장을 24시간 재시도 창으로 명시한다.

## 권고 최소 데이터 기준선

| 모델 | 핵심 필드/관계 | 불변·변경 규칙 |
|---|---|---|
| Draft | owner, state, revision, geometry tagged union, furniture/placements | ACTIVE만 조건부 변경; 공개 뒤 PUBLISHED terminal |
| LayoutSnapshot | snapshotSchemaVersion, geometryVersion/kind/payload, walls/structures, snapshotFurniture/placements | 생성 뒤 불변; 버전별 decoder 영구 지원 |
| Post | owner, layoutSnapshotId, content, own visibility | 내용/Snapshot 불변; effective visibility의 부모 |
| Feedback | postId, authorId, kind, receptionStatus, statusRevision | Comment/Proposal의 공통 헤더; status만 Post 작성자가 변경 |
| Comment | feedbackId, plain-text body | Feedback과 같은 트랜잭션에서 생성, 내용 불변 |
| Proposal | feedbackId, baseLayoutSnapshotId, complete placements | base는 Post Snapshot과 동일, 내용/배치 불변 |
| FeedbackStatusEvent | feedbackId, from/to, actor, revision, time, requestId | append-only, 상태 변경과 같은 트랜잭션 |
| VisibilityAudit | target, actor, action, reason, time, policyVersion | append-only; 부모 회수는 자식 effective visibility에 반영 |

## 권한·경쟁 기준선

| 조건 | Feedback 상태 읽기 | Feedback 상태 변경 |
|---|---|---|
| Post와 Feedback 모두 public | 공개 응답에 포함 | Post 작성자 성공, 그 외 인증 사용자 403, 비로그인 401 |
| Feedback 자체 withdrawn/taken_down | 404 | 404 |
| 부모 Post withdrawn/taken_down | 자식 포함 404 | 404 |
| public Feedback + stale `expectedStatusRevision` | 현재 상태 읽기 가능 | Post 작성자에게 409, 상태/audit 불변 |

인증 principal, Post 소유권, 부모/자식 effective visibility, expected revision 확인과 상태/audit 갱신은 하나의 트랜잭션 또는 동등한 조건부 UPDATE로 처리해야 한다.

## 최종 판정과 다음 조치

- Core MVP 직사각형 편집·불변 Snapshot/Proposal 방향: **구현 가능**.
- P0 Feedback/가시성: **BCR-MAJ-01~02 및 BCR-MAJ-05 반영 전 계약 착수 보류**.
- R3-A 직교 다각형: **계산·성능상 가능**, BCR-MAJ-04의 정규형/fixture를 Shape spike 입력과 승격 조건으로 추가해야 함.
- R4-A 읽기 전용 3D: **2D 기반 파생 보기로 가능**, BCR-MAJ-03의 tagged geometry와 방/가구 표시 범위 통일이 필요함.
- 공유 계약/코드 영향: 이 검토에서는 `DECISIONS.md`, `packages/contracts/`, `packages/domain/`, `apps/api/`, `infra/`를 변경하지 않았다. Planner가 제품 문서를 정리한 뒤 후속 태스크에서 단일 계약 소유자를 지정해야 한다.
- 검증: 최신 문서와 DEC-008의 교차 검토만 수행했으며 제품 코드·DB 마이그레이션 테스트는 대상이 아니다.
