# MVP 요구사항 및 수용 기준

## 우선순위

| 우선순위 | 의미 |
|---|---|
| P0 | 공개 베타 필수. 미충족 시 출시하지 않는다. |
| P1 | P0 안정화 후 첫 보완 릴리스 후보. |
| P2 | MVP 범위 밖. 별도 제품 결정과 태스크가 필요하다. |

## 기능 요구사항

| ID | P | 요구사항 | 검증 가능한 수용 기준 |
|---|---|---|---|
| FR-01 | P0 | 인증·권한·존재 은닉 규칙을 일관되게 적용한다. | 소유자는 인증 세션 `principal.userId`에서만 정한다. 비로그인 보호된 쓰기는 401, 숨겨진/타인 Draft와 `withdrawn/taken_down` 공개 객체는 404, 이미 공개된 대상의 정책상 금지만 403을 반환한다. 공개 Post/Proposal/Comparison은 비로그인도 읽고, 쓰기는 로그인 뒤 원래 대상/입력 맥락으로 복귀한다. |
| FR-02 | P0 | 사용자는 소유자 전용 Draft를 만들고 불완전 상태를 저장·재진입한다. | 빈 Draft 생성이 가능하다. `ACTIVE` Draft만 수정·공개할 수 있고 방/가구가 없거나 충돌·필드 오류가 있어도 소유자만 저장·재진입할 수 있다. 공개 성공 뒤 Draft는 terminal `PUBLISHED`가 되어 소유자 목록/직접 URL에서는 읽기 전용 Post 링크를 보이고, 타인은 404다. 내 배치 목록은 ACTIVE Draft/PUBLISHED Draft/Public Post를 구분하고 빈·로딩·실패·재시도 상태를 제공한다. |
| FR-03 | P0 | Draft는 직사각형 방, 구조 요소, 가구를 재현 가능하게 기록한다. | 방은 각 변 1,000~20,000 mm다. 구조 요소는 `kind, wall, offsetMm, widthMm`을 가지며 문/창은 각 0~4개, 폭 100 mm 이상, `0 ≤ offset`, `offset+width ≤ wallLength`를 만족한다. 가구는 0~20개, 이름·100~10,000 mm 폭/깊이를 가진다. 한도/형식 오류는 필드와 요약으로 표시한다. |
| FR-04 | P0 | 가구는 같은 좌표 계약으로 편집·저장·렌더링된다. | `x/y`는 회전 적용 후 점유 사각형 좌상단의 정수 mm이고 rotation은 0/90/180/270이다. 90/270도에서 폭·깊이가 교환된다. 포인터·터치·키보드 모두 선택·이동·명시적 회전이 가능하다. 포인터/터치/방향키 이동은 10 mm 스냅, Shift+방향키는 100 mm, 속성 패널 입력은 1 mm다. Escape는 진행 중 조작을 취소하고 선택·초점을 유지한다. |
| FR-05 | P0 | 원본과 Proposal 배치의 유효성을 클라이언트와 서버가 같은 규칙으로 검사한다. | 방 밖, 가구 간 양의 면적 교차, 구조 요소 keep-clear 영역과의 양의 면적 교차는 공개를 거절한다. 반개방 사각형 규칙에 따라 변/경계 접촉은 허용한다. 문/창 보호영역은 벽에서 실내로 800 mm 깊이의 직사각형이다. 충돌 응답은 대상 가구/구조 ID와 `OUT_OF_BOUNDS`, `FURNITURE_OVERLAP`, `STRUCTURE_OVERLAP`를 제공하고 UI의 Canvas·목록·요약과 연결된다. Draft 저장은 막지 않는다. |
| FR-06 | P0 | 유효한 최신 ACTIVE Draft 하나는 불변 Public Post 하나로만 공개한다. | 공개에는 가구 1개 이상, 유효한 방/구조/배치, 제목, 최신 revision이 필요하다. 서버는 하나의 트랜잭션으로 유효성 검사, 불변 `LayoutSnapshot`과 고정 `Post.layoutSnapshotId` 생성, Draft `PUBLISHED` 전환, `publishedPostId`, 멱등 결과를 기록한다. Draft→Post는 유일하다. 이미 PUBLISHED Draft를 다른 멱등 키로 공개해도 새 Snapshot/Post를 만들지 않고 기존 Post를 `200 ALREADY_PUBLISHED`로 반환한다. |
| FR-07 | P0 | Public Post와 Snapshot은 공개 읽기 전용이며 안전 회수 시 공개에서 숨긴다. | 상세는 제목·설명·원본 Snapshot·가구 목록·댓글·Proposal 목록을 보인다. 작성자를 포함한 누구도 원본 내용을 편집할 수 없다. 작성자 withdraw 또는 운영자 takedown은 내용을 바꾸지 않고 public API에서 대상과 Post의 자식 댓글/Proposal을 404로 숨긴다. |
| FR-08 | P0 | 로그인 사용자는 Public Post에 불변 가이드 댓글을 남긴다. | 댓글은 앞뒤 공백 제거 후 비어 있지 않은 plain text, Unicode code point 최대 1,000자다. 줄바꿈을 허용하며 `(createdAt ASC, id ASC)`로 표시한다. 성공 댓글은 목록 끝에 추가하고 초점을 강제로 옮기지 않는다. P0에는 댓글 수정·삭제가 없다. |
| FR-09 | P0 | 로그인 사용자는 Public Post의 불변 Proposal을 만든다. | Proposal은 그 Post의 고정 `baseLayoutSnapshotId`와 원본의 모든 `snapshotFurnitureId`를 복제한다. 요청은 각 ID에 정확히 하나의 x/y/rotation만 포함해야 하며 누락·중복·추가 ID, 구조/가구 정의 변경, 유효하지 않은 배치를 422로 거절한다. 설명은 plain text 2,000자 이내 필수다. 전 항목 unchanged이면 설명 제안 확인을 받고 취소 시 입력을 유지한다. |
| FR-10 | P0 | Proposal은 기준 원본과 독립적으로 불변 보존된다. | Proposal의 `baseLayoutSnapshotId`는 자신이 속한 Post의 `layoutSnapshotId`와 같고 이후 바뀌지 않는다. 공개·조회·비교가 원본이나 다른 Proposal을 변경하지 않는다. P0에는 Proposal 내용 수정이 없으며 정정은 새 Proposal 공개다. 작성자 withdraw 또는 운영자 takedown은 public API에서 Proposal을 404로 숨기고 audit을 남긴다. |
| FR-11 | P0 | 사용자는 원본과 하나의 Proposal을 같은 기준으로 시각·비시각적으로 비교한다. | 서버는 `snapshotFurnitureId`로 원본/Proposal을 조인해 moved/rotated/unchanged를 계산한다. wide는 동기화된 camera의 나란히 보기, compact는 `원본`/`제안` 단일 선택 탭과 공유 camera 상태를 제공한다. 접근 가능한 변경 목록/표는 각 가구의 이름, 변경 종류, 원본 x/y/rotation, 제안 x/y/rotation을 프로그램적으로 노출한다. unchanged만 있으면 그 사실과 값도 텍스트로 알린다. 불일치/손상은 내부 ID 없는 비교 불가/재시도/Post 복귀 상태가 된다. |
| FR-12 | P0 | 쓰기 실패·재시도·동시 저장이 입력 손실이나 중복을 만들지 않는다. | Draft 생성/수정/공개, 댓글/Proposal 생성 명령은 operation별 `Idempotency-Key`를 사용한다. `(principal, operation, key)`가 같은 동일 요청은 최초 결과를 재응답하고 다른 payload면 `409 IDEMPOTENCY_KEY_REUSED`다. Draft 변경/공개에는 `expectedRevision`을 요구하고 불일치면 `409 REVISION_CONFLICT`와 안전한 최신 revision을 반환한다. PUBLISHED Draft의 다른 키 재공개는 기존 Post `200 ALREADY_PUBLISHED`다. UI는 현재 입력을 보존하고 최신본 미리보기 뒤 다시 열기를 확인한다. 멱등 기록·Snapshot/Post 생성·Draft terminal 전환은 한 트랜잭션이다. |
| FR-13 | P0 | 핵심 편집·읽기는 키보드, 터치, 보조기술에서 완료 가능하다. | 모든 실행 제어는 이름·키보드 초점을 가진다. 가구 목록/속성 패널은 Canvas와 동등한 조작면으로 이름·x/y·회전·충돌을 노출한다. 선택·저장·충돌·오류는 색 이외 텍스트와 live region으로 전달한다. 비교 변경 표는 Canvas를 보지 않고 원본↔제안 값과 changed/unchanged를 읽고 탐색할 수 있다. 터치 실행 타깃은 44×44 CSS px 이상이다. 키보드/낭독기, 터치만, 포인터 각각으로 F1/F3와 키보드/낭독기 F4 완료 수동 시나리오가 있다. |
| FR-14 | P0 | 화면과 하위 영역은 비동기·세션·이탈 상태를 복구 가능하게 처리한다. | F1~F4 각각 initial loading, ready, empty(해당 시), submitting, recoverable error, access denied/not found를 정의한다. 댓글/Proposal 목록은 본문과 독립적으로 실패/재시도한다. 세션 만료 시 Draft·댓글·Proposal 입력을 메모리에 보존해 로그인 뒤 복귀하고, dirty 편집기의 이탈은 확인한다. |
| FR-15 | P0 | 공개 주거·사용자 콘텐츠의 최소 회수·신고·운영 집행 경로를 제공한다. | Post/Proposal/Comment 공개 전 개인정보·정확한 주소/식별 정보 비포함과 공개 노출을 확인한다. 작성자에게 자신의 객체 `withdraw`와 모든 공개 객체의 신고/공개중단 요청 경로를 제공한다. 운영자는 `takedown`할 수 있고 두 행위는 actor·대상·시각·사유 코드·상위 객체 연쇄 결과 audit을 남긴다. 처리 대상은 public API에서 404다. |
| FR-16 | P1 | 사용자는 공개 콘텐츠의 수정·삭제·복원·일반 비공개 전환을 관리한다. | P0 불변 모델과 safety withdraw/takedown을 깨지 않도록 Post/Proposal/Comment soft delete, Proposal version, 제목/설명 수정, 복원·가시성·자식 콘텐츠 연쇄 정책 및 URL/복구 정책을 별도 정의·검증한다. |
| FR-17 | P1 | 편집 실수의 실행 취소/다시 실행을 보완한다. | 최소 한 단계 undo/redo를 별도 수용 기준으로 구현한다. |
| FR-18 | P2 | 링크 전용 공유·초대·팀 권한을 지원한다. | 권한 감사·가시성 전이 정책을 먼저 확정한다. |
| FR-19 | P2 | 임의 각도·구멍·다중 방·이미지 기반 입력·실시간 협업을 지원한다. | 좌표·충돌·방 그래프·동시성 모델의 별도 설계 및 마이그레이션 계획 없이는 추가하지 않는다. |
| FR-20 | P0 | Post 작성자는 각 Comment 또는 Proposal의 상담 결정 상태를 관리한다. | Comment/Proposal 생성은 1:1 Feedback header와 기본 `open`을 원자적으로 만든다. `receptionStatus`는 `open`, `acknowledged`, `planned`, `declined`이고 Post 작성자만 effective public Feedback에서 어느 값으로든 재설정할 수 있다. 동일 상태 재요청은 성공 no-op, stale `expectedStatusRevision`은 `409 FEEDBACK_REVISION_CONFLICT`다. 상태 변경은 콘텐츠·Proposal 배치·Snapshot을 바꾸지 않으며 append-only event, 변경 시각, 최소 공개 표기 `Post 작성자`를 남긴다. `planned`는 반영 의향일 뿐 자동 적용·새 Draft·실제 반영 완료가 아니고 개수 제한이 없다. |
| FR-21 | P1 | 사용자는 벽 순차 작성기로 단일 비직사각형 방을 직접 만든다. | 기준 데이터는 시작 꼭짓점과 순서형 Canvas 기준 N/E/S/W·`lengthMm` 벽 목록이며 각 벽은 생성 시 불변 `draftWallId`를 가진다. Canvas/터치는 같은 목록에 다음 벽을 제안한다. 상태는 `not_started → drawing_open_chain → closable → closed_valid | closed_invalid → structure_placement → furniture_placement`이고, 어느 폐합 상태/구조·가구 배치 상태에서도 명시 `방 다시 열기 → drawing_open_chain`이 가능하다. `방 닫기`는 명시 행동이며 canonical 방향·시작점/ID mapping을 구조 요소 배치 전에 확정한다. open chain은 Draft 저장/재진입만 가능하고 구조·가구·공개는 불가하다. 닫힌 ring의 단일 길이 수정은 제공하지 않으며 다시 열어 순서형 벽을 수정·재폐합한다. 각 입력 방식으로 6벽 L자 방을 시작·폐합·재개방·수정·저장하는 수용 시나리오가 있다. |
| FR-22 | P2 | 사용자는 2D Snapshot의 읽기 전용 입체 배치 미리보기를 본다. | R4-A 이전에는 구현하지 않는다. R4-A는 Post/Proposal 상세에서만 같은 Snapshot의 방 shell과 모든 가구 footprint 기본 높이 prism을 보여 준다. 실제 높이·형상·문창 opening·통로/안전 판단은 지원하지 않는다는 지속 고지를 보이고, 2D가 기본이며 미지원/실패/성능 폴백은 같은 맥락의 2D로 돌아간다. 원안/제안 3D 동시 비교는 R4-B 이후다. |

## 비기능 요구사항

| ID | P | 요구사항 | 검증 가능한 수용 기준 |
|---|---|---|---|
| NFR-01 | P0 | 좌표·스냅샷·비교는 재현 가능해야 한다. | API/저장소/클라이언트는 정수 mm를 값 변경 없이 왕복한다. 같은 Snapshot JSON의 문/창/가구 경계·90도 회전·접촉 예제에서 Frontend와 Backend가 같은 충돌 결과를 낸다. 모든 합산 검증은 안전한 64비트 산술 또는 동등한 overflow 방지를 사용한다. |
| NFR-02 | P0 | 접근 제어와 세션 안전성을 보장한다. | Actor × Resource 상태 × Operation 매트릭스 테스트가 FR-01 상태 코드를 확인한다. 쿠키 세션을 쓰면 상태 변경 요청에 CSRF 방어를 둔다. 오류·로그에는 타 사용자 ID, 숨겨진 리소스 상태, 민감한 본문을 넣지 않는다. |
| NFR-03 | P0 | 320 px부터 wide까지 반응형·접근 가능한 레이아웃을 제공한다. | compact 320~767, medium 768~1023, wide 1024+에서 정보 순서·패널·저장 영역 규칙을 구현한다. 320 px와 확대 텍스트에서 가로 페이지 스크롤 없이 필수 행동이 가능하고 compact 비교 탭의 선택 상태가 프로그램적으로 노출된다. |
| NFR-04 | P0 | 실패와 정합성 결함을 관측 가능하게 한다. | 저장/공개/댓글/Proposal/비교 실패는 요청 유형·안전한 오류 코드·시간·requestId를 기록한다. 오류 계약은 최소 `code, message, fieldErrors, conflicts, requestId`를 지원하며 권한 오류에는 비밀 정보를 넣지 않는다. |
| NFR-05 | P1 | 단일 방 편집은 반응성이 있어야 한다. | 가구 20개·구조 8개 유효 배치에서 선택·이동·회전 뒤 화면 피드백이 지원 브라우저 개발 환경에서 200 ms 이내 시작한다. |
| NFR-06 | P0 | 공개 쓰기와 신고는 남용 방지·감사 가능해야 한다. | 댓글은 인증 principal당 10건/시간, Proposal은 5건/시간, 신고는 5건/시간으로 제한하고 초과 시 안전한 429를 반환한다. 비로그인 신고는 챌린지(CAPTCHA 또는 동등한 봇 방어) 통과와 해시 IP당 3건/일 한도를 요구한다. 운영자 withdraw/takedown은 일반 사용자 API와 분리된 권한을 요구하며 감사 기록을 남긴다. |
| NFR-07 | P0 | 2D Snapshot은 향후 공간 표현을 안전하게 확장할 수 있어야 한다. | Snapshot은 `snapshotSchemaVersion`과 tagged `geometry(version, kind, payload)`를 가진다. v1 `RECTANGLE`과 v2 후보 `ORTHOGONAL_POLYGON`은 version-kind 불일치를 거절한다. 기존 v1 Draft/Snapshot을 제자리 변환하지 않고, version별 decoder와 canonical boundary adapter가 v1 비교 결과를 바꾸지 않는다. 미지원 version은 `UNSUPPORTED_GEOMETRY_VERSION`으로 안전히 관측한다. 3D는 `previewProfileVersion`을 가진 파생 projection이며 Snapshot을 수정하지 않는다. |

## 데이터·API 계약 최소선

후속 Backend 태스크는 아래를 최종 스키마가 아닌 불변식 기준선으로 사용한다.

1. `LayoutSnapshot`은 방, 구조 요소, 스냅샷 가구 정의, 각 가구의 x/y/rotation을 자체 포함하고 불변이다.
2. `Post.layoutSnapshotId`와 `Proposal.baseLayoutSnapshotId`는 생성 후 변경할 수 없으며 후자는 전자와 동일하다.
3. Proposal 배치는 변경 가능한 사용자 가구 카탈로그가 아니라 불변 `snapshotFurnitureId`의 완전한 집합을 참조한다.
4. 생성 명령의 멱등 키는 최소 24시간 보관한다. 같은 키의 요청 해시가 다르면 409이다.
5. 공개 전 Draft state/revision, 부모 public 상태 검사, 관계 생성, `publishedPostId` 유일성, 멱등 결과 기록은 원자적으로 처리한다. PUBLISHED Draft 재공개는 기존 Post 결과만 반환한다.
6. withdraw/takedown은 내용과 불변 Snapshot을 바꾸지 않고 가시성·audit·부모→자식 공개 차단을 원자적으로 처리한다.
7. P0에는 독립 public Snapshot 조회 endpoint를 두지 않는다. Snapshot은 현재 public인 부모 Post의 상세/비교에서만 읽히며, 부모가 withdrawn/taken_down이면 Snapshot과 모든 자식 조회는 404다.
8. 목록은 UTC `createdAt`과 ID의 안정적 순서, 불투명 cursor, 페이지 크기 20, `다음 항목 불러오기` 동작을 사용한다.
9. Feedback header는 `id, postId, authorId, kind(COMMENT|PROPOSAL), receptionStatus, statusRevision, statusChangedAt, statusChangedBy`를 가진다. Comment 본문/Proposal 배치·설명은 Feedback과 1:1이며 생성 시 같은 트랜잭션으로 기본 `open`과 함께 만든다. 상태 event는 `(feedbackId, from, to, actorId, revision, occurredAt, requestId)` append-only다.
10. reception status와 own visibility는 분리한다. `effectivePublic = parentPostEffectivePublic && ownAuthorWithdrawal 없음 && ownModerationTakedown 없음`이다. 부모 회수는 자식 own visibility/reception을 변경하지 않고 조회·상태 변경만 404로 막는다. withdraw/takedown/report도 Idempotency-Key를 사용하며 같은 actor의 동일 회수 새 key는 성공 no-op, 작성자 withdraw와 운영자 takedown 경쟁은 두 audit 사유를 보존한다.

## R3-A와 R4-A 승격 계약

R3-A/R4-A는 Core MVP 출시 조건이 아니라 후속 승격 조건이다. 아래 계약을 통과하지 못하면 해당 기능을 출시하지 않는다.

### R3-A 직교 다각형 정규형·복구

1. 저장 ring은 마지막 점을 반복하지 않는 `vertices[4..12]`다. 벽 수는 짝수이고 모든 연속 edge는 x 또는 y 하나만 달라야 한다.
2. 서버는 화면 좌표 시계방향 winding, `minX=minY=0`, `y` 후 `x`가 최소인 꼭짓점 시작으로 canonical JSON/hash를 반환한다. 명시 폐합 응답은 모든 edge의 `{draftWallId, canonicalEdgeIndex, canonicalDirection(same|reversed)}`를 포함한다. canonical edge의 안정 ID는 `draftWallId`이고 공개 Snapshot에는 동일 값의 `snapshotWallId`로 복사한다. index/좌표 hash로 wall ID를 새로 만들지 않는다. 0 길이, 연속 공선, 즉시 180도 역행, 중복 꼭짓점, 비인접 edge의 교차/접촉, 대각선, 구멍/다중 ring은 거절한다.
3. 구조 요소 배치는 canonical direction이 확정된 `closed_valid` 뒤에만 가능하다. 예외적인 import/재폐합에서 구조 요소가 있는 edge가 반전되면 같은 원자 연산에서 `newOffsetMm = wallLengthMm - oldOffsetMm - widthMm`을 적용하고 `0 ≤ newOffsetMm` 및 `newOffsetMm + widthMm ≤ wallLengthMm`, keep-clear를 다시 검사한다. 실패는 자동 보정·삭제가 아니라 `closed_invalid`이다. 삭제 wall의 문/창은 dangling 오류가 되며 자동 재부착/이동/삭제하지 않는다.
4. 닫힌 ring의 단일 길이 수정은 허용하지 않는다. `방 다시 열기`는 기록된 closing wall을 제거하고 그 다음 edge부터 open chain을 재구성한다. 남은 `draftWallId`와 문/창·가구 레코드는 유지하며, chain 안의 길이 수정은 이후 꼭짓점을 순서대로 재계산한다. 재폐합 때 canonical map, 문/창 offset/keep-clear, 모든 가구의 polygon 포함을 재검사해 `closed_valid` 또는 `closed_invalid`으로 전이한다.
5. open chain의 zero length, wall count exceeded, diagonal, close 불가 신규 입력은 벽 목록에 추가하지 않고 입력·오류를 유지한다. 재폐합이 self-intersection·dangling 구조·방 밖 가구를 만들면 Draft에는 `closed_invalid`으로 보존하고 공개만 막는다.
6. 가구 직사각형은 방 polygon 밖과 양의 면적으로 교차하면 무효이며 접촉은 허용한다. 문/창 keep-clear는 canonical inward normal로 800 mm extrude한 뒤 room polygon과 clip한 영역이다. 오목부 밖 부분은 충돌 영역이 아니다.
7. 승격 fixture는 대표 주거 10개 외에 최소/최대 벽, L/U/계단형 오목부, 자기 교차, vertex 접촉, 공선/역행, 닫힘 실패, 100/800 mm 경계, 문/창 경계, notch를 가로지르는 가구를 포함한다. 같은 ring을 clockwise/counter-clockwise·서로 다른 시작점으로 입력한 뒤 문/창을 포함해 canonical geometry/hash와 `canonicalEdgeIndex + canonical 방향 기준 offsetMm + widthMm` anchor checksum이 일치해야 한다. 각 Snapshot 안에서는 `draftWallId → snapshotWallId` mapping이 보존되고 publish→Proposal→Comparison에서 그 wall ID/구조 위치가 불변이어야 한다. FE/BE golden checksum과 canonicalization property/fuzz test가 일치해야 한다.

### R4-A 입체 배치 미리보기 게이트

1. R4-A의 입력은 현재 public Post 또는 Proposal의 단일 Snapshot이다. 출력은 기본 높이 방 shell과 모든 가구 footprint 기본 높이 prism이며 x/y/yaw 대응만 표현한다. 2D keep-clear는 바닥 표시만 가능하고 실제 문/창 opening, 개별 가구 height/asset, 안전/통로/시야 판단은 범위 밖이다.
2. profile의 기본 wall/prism height, 2D y-down→3D 축/yaw 변환, renderer 버전은 `previewProfileVersion`으로 고정한다. 캐시는 `(snapshotId, geometryVersion, previewProfileVersion, rendererVersion)`을 키로 하고 profile 변경은 Snapshot/Proposal 변경이 아니다.
3. 대표 과업에서 위치·회전·오목 코너 이해 성공률 80% 이상, 2D 대비 완료 시간 10% 이상 악화 없음, 실제 높이 오해 10% 미만이어야 한다. p75 첫 유의미 렌더 3초 초과, p75 상호작용 30fps 미만, context loss/메모리 오류가 스파이크 한도를 넘으면 자동 2D 폴백하며 R4-A를 출시하지 않는다.
4. keyboard camera, `보기 초기화`, reduced motion, 전환 뒤 초점 복귀, Canvas 밖 동일 2D 값 표를 제공한다. `loading`, `renderer unavailable`, `context lost`, `performance fallback`, `invalid geometry`, `user chose 2D` 모두 같은 Snapshot의 2D로 복귀한다.

## Proposed 결정과 OQ

| ID | 권고 | 근거/결정 전 제약 |
|---|---|---|
| DEC-003 | 기하·좌표·800 mm/10 mm 기준 | 공유 Proposed 기준선. OQ-01은 표시 단위/시각화 검증만 남는다. |
| DEC-004~006 | 수명주기·권한·멱등/revision | 공유 Proposed 기준선. 후속 계약은 임의로 변경하지 않는다. |
| DEC-007 | 안전 회수·신고·남용 대응 | 공유 Proposed 기준선. OQ-05는 운영 SLA/보존·통지 상세만 남는다. |
| OQ-02 | 서버 code point 한도와 UI counter 표현 | Backend code point를 제한 기준으로 채택. UI는 code point 수를 접근 가능한 텍스트로 표시하고, grapheme 보조 표시 여부는 Designer가 검토한다. |
| OQ-03 | P1 복원·일반 soft delete/version/보존 기간 | P0 safety withdraw/takedown과 별개. |
| OQ-04 | 동일 Proposal 확인 문구/분석 이벤트 | FR-09 동작은 고정. |
