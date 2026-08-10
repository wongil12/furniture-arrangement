# Decision Log

## DEC-001: 작업 공간 범위

- 날짜: 2026-08-06
- 상태: Accepted
- 결정: 모든 에이전트 설정과 산출물은 이 저장소 내부에만 둔다. 사용자 전역 Codex 설정은 변경하지 않는다.
- 이유: 프로젝트 간 설정 오염을 막고 저장소와 함께 협업 규칙을 버전 관리하기 위해서다.

## DEC-002: 재배치 제안 보존 방식

- 날짜: 2026-08-06
- 상태: Accepted
- 결정: 재배치 제안은 원본을 덮어쓰지 않는 파생 버전으로 모델링한다. MVP 기준선에서는 공개 Proposal의 내용과 기준 Snapshot도 불변이며, 정정은 새 Proposal을 공개한다. 안전 목적의 가시성 회수는 DEC-004 및 DEC-007을 따른다.
- 영향 요구사항: FR-09~FR-11, FR-16
- 검토 담당: Planner, Backend Developer, Reviewer

## DEC-003: P0 좌표·기하 계약

- 날짜: 2026-08-07
- 상태: Accepted
- 결정: 길이와 위치는 정수 mm이며, 방 좌상단이 `(0,0)`, x는 오른쪽, y는 아래, 회전은 시계방향이다. 가구 `x/y`는 회전 적용 후 축 정렬 점유 사각형의 좌상단이고 회전은 `0/90/180/270`만 허용한다. 90/270도에는 폭·깊이를 교환한다. 구조 요소는 `kind, wall, offsetMm, widthMm`을 가지며, 벽 기준 모서리부터 시계방향으로 offset이 증가한다.
- 결정: 방은 각 변 1,000~20,000 mm, 가구 각 변은 100~10,000 mm, 구조 요소 폭은 100 mm 이상이다. 문/창 keep-clear는 벽에서 실내로 800 mm인 축 정렬 사각형이며, 가구 이동은 10 mm snap, 속성 입력은 1 mm 정수다. 반개방 사각형의 양의 면적 교차만 충돌이고 경계 접촉은 허용한다.
- 이유: Frontend/Backend가 같은 입력에서 같은 충돌·회전·비교 결과를 재현하는 가장 단순한 단일 방 모델이다. 800 mm는 법규/안전 보장이 아닌 제품 UI 제약이다.
- 영향 요구사항: FR-03~FR-05, FR-11, NFR-01
- 후속: Backend 단일 소유 계약 태스크는 공통 fixture와 overflow 안전 검증을 만들고, Designer는 사용자 단위 표시와 keep-clear 표현을 명세한다.

## DEC-004: Draft 공개와 공개 콘텐츠 수명주기

- 날짜: 2026-08-07
- 상태: Accepted
- 결정: Draft 상태는 `ACTIVE`와 terminal `PUBLISHED`다. `ACTIVE` Draft만 소유자가 revision 조건부 수정·공개할 수 있다. 성공 공개 트랜잭션은 Snapshot/Post 생성과 함께 Draft를 `PUBLISHED`로 전환하고 `publishedPostId`를 기록한다. Draft 하나는 Post 하나만 만들며, 이후 다른 Idempotency-Key의 공개 요청도 기존 Post를 `200 ALREADY_PUBLISHED`로 반환한다. `PUBLISHED` Draft는 소유자에게 읽기 전용 Post 링크로 보이고, 타인은 404다.
- 결정: Post/Proposal/Comment의 내용과 기준 Snapshot은 P0에서 수정되지 않는다. 다만 실수 공개·신고·운영 집행을 위한 `withdrawn`/`taken_down` 가시성 상태는 내용을 고치지 않는 terminal 안전 상태다. 공개 API는 이 상태를 404로 취급한다. Post가 안전 상태가 되면 자식 댓글/Proposal도 공개 API에서 404로 숨긴다.
- 이유: 공개 결과의 재현성 및 Draft→Post 유일성을 유지하면서 공개 주거/사용자 콘텐츠의 즉시 노출 중단 경로를 제공한다.
- 영향 요구사항: FR-02, FR-06~FR-10, FR-12, FR-15, NFR-02, NFR-04
- 후속: Backend 단일 소유 계약 태스크는 Draft→Post 유일 제약·조건부 갱신·가시성 연쇄 및 audit 시험을 정의한다. P1에서 사용자 복원·편집·soft-delete 보존 기간을 별도 결정한다.

## DEC-005: 인증 주체와 오류 의미

- 날짜: 2026-08-07
- 상태: Accepted
- 결정: 소유자/작성자는 요청 본문이 아닌 인증 세션의 불변 `principal.userId`에서만 정한다. 비로그인 보호된 쓰기는 `401 AUTHENTICATION_REQUIRED`, 존재를 숨겨야 하는 Draft·withdrawn/taken_down 객체 또는 타인 Draft 변경은 `404 RESOURCE_NOT_FOUND`, 이미 공개된 객체의 정책상 금지만 `403 FORBIDDEN`이다. 안전 회수된 부모의 자식 공개 조회도 404다.
- 이유: 객체 존재와 타 사용자 정보를 노출하지 않으면서 UI가 로그인·권한·미발견을 일관되게 안내한다.
- 영향 요구사항: FR-01, FR-07~FR-10, NFR-02
- 후속: 인증 공급자, 세션 수명, 쿠키 선택 시 CSRF 구현은 Backend 인증 태스크가 확정한다.

## DEC-006: 멱등성과 Draft 낙관적 동시성

- 날짜: 2026-08-07
- 상태: Accepted
- 결정: Draft 생성/수정/공개, Comment/Proposal 생성에는 `(principalUserId, operation, Idempotency-Key)`가 유일한 멱등 키다. 동일 키·동일 정규화 요청 해시는 최초 결과를 재응답하고, 동일 키·다른 해시는 `409 IDEMPOTENCY_KEY_REUSED`다. Draft 수정/공개는 `expectedRevision`을 요구하며 불일치는 `409 REVISION_CONFLICT`다. 멱등 기록은 최소 24시간 보관한다.
- 결정: Draft 공개는 Draft 상태·revision을 조건으로 원자적으로 갱신한다. 이미 `PUBLISHED`인 Draft의 공개는 키와 무관하게 기존 `publishedPostId`의 `200 ALREADY_PUBLISHED`를 반환하며 새 Snapshot/Post를 만들지 않는다.
- 이유: 타임아웃 재시도와 다기기 저장에서 중복 게시·마지막 쓰기 덮어쓰기를 방지한다.
- 영향 요구사항: FR-06, FR-12, NFR-04
- 후속: Backend 단일 소유 계약 태스크가 요청 해시, DB 제약, 트랜잭션 격리와 경쟁 테스트를 확정한다.

## DEC-007: P0 공개 콘텐츠 안전·남용 대응

- 날짜: 2026-08-07
- 상태: Accepted
- 결정: P0은 공개 전 개인정보/정확한 주소·식별 정보 비포함 및 공개 노출을 확인하는 고지를 제공한다. Post/Proposal/Comment마다 신고/공개중단 요청 경로를 제공한다. 작성자는 자신이 작성한 공개 객체의 `withdraw`를 요청해 즉시 public API에서 숨길 수 있으며, 운영자는 어느 공개 객체든 긴급 `takedown`할 수 있다. 두 동작은 내용을 변경하지 않고 actor, 대상, 시각, 사유 코드, 상위 객체 연쇄 결과를 감사 기록한다.
- 결정: Post withdraw/takedown은 자식 댓글·Proposal을 함께 숨긴다. P0 한도는 댓글 10건/시간/인증 principal, Proposal 5건/시간/인증 principal, 신고 5건/시간/인증 principal이다. 비로그인 방문자도 공개 객체 신고 경로를 이용할 수 있으나 챌린지(CAPTCHA 또는 동등한 봇 방어)를 통과해야 하며 해시된 IP 기준 3건/일로 제한한다. 초과 시 안전한 429 응답을 사용한다.
- 결정: 비로그인 신고 rate limit용 주소 표식은 신뢰한 프록시 경계에서만 얻고, raw IP를 영구 저장하지 않는다. 회전 비밀키 기반 HMAC 등 역추적을 줄이는 가명 표식과 24시간 이하 TTL을 사용하며, 전달 헤더 신뢰 경계·키 회전·우회 테스트는 Backend 보안 계약에 포함한다.
- 이유: 사용자 편집 불변성과 운영상 노출 중단을 구분해 실수 공개·개인정보·악성 콘텐츠의 최소 대응 경로를 만든다.
- 영향 요구사항: FR-06~FR-10, FR-15, NFR-02, NFR-04, NFR-06
- 후속: 운영자 권한, 신고 큐, 보존·통지 정책은 Backend/운영 태스크가 단일 소유자로 구현하며 공개 베타 전 Reviewer가 검증한다.

## DEC-008: 공간 모델 확장과 상담 피드백 루프

- 날짜: 2026-08-07
- 상태: Accepted
- 결정: 핵심 MVP의 편집·게시·비교 검증은 단일 직사각형 방을 유지한다. R3-A 후보는 `벽 순차 작성기`로 만드는 단일 폐합 직교 다각형이다. 시작 꼭짓점 뒤 순서형 벽(`canvas` 기준 N/E/S/W + `lengthMm`)을 추가·수정하는 벽 목록이 기준 데이터이고 Canvas/터치는 그 동일 목록에 다음 벽을 제안한다. 상태는 `not_started → drawing_open_chain → closable → closed_valid | closed_invalid → structure_placement → furniture_placement`이다. 명시적 `방 닫기`만 폐합을 만들며 open chain은 Draft 저장 가능하지만 구조·가구·공개는 불가하다.
- 결정: R3-A ring은 마지막 점을 반복하지 않는 `vertices[4..12]`의 단일 폐합 직교 단순 다각형이다. 0 길이, 연속 공선, 즉시 180도 역행, 중복 꼭짓점, 비인접 변 교차/접촉, 대각선, 구멍, 다중 방은 거절한다. 벽 수는 짝수, 최소 벽 길이는 100 mm, bounding box 각 변은 1,000~20,000 mm다. 화면 좌표 시계방향 winding, `minX=minY=0`, `y→x` 최소 꼭짓점 시작으로 canonicalize한다. 가구는 사각형 내부의 양의 면적이 room polygon 밖과 교차하면 무효이고 경계 접촉은 허용한다. wall은 안정된 `snapshotWallId`를 가지며 문/창은 wall-local offset을 참조한다. 삭제된 wall의 문/창은 자동 이동/삭제하지 않고 dangling 오류로 공개를 막는다. keep-clear는 inward 800 mm extrusion을 room polygon과 clip한 영역이다.
- 결정: 각 순차 입력 벽에는 생성 시 불변 `draftWallId`를 부여한다. 최초 명시 폐합은 구조 요소 배치보다 먼저 서버에서 완료하며, 응답은 각 벽의 `{draftWallId, canonicalEdgeIndex, canonicalDirection(same|reversed)}` 매핑을 반환한다. `canonicalEdgeIndex`는 정규 ring의 표시 순서일 뿐 anchor가 아니며, `draftWallId`를 canonical wall ID로 유지해 공개 Snapshot에 같은 값의 `snapshotWallId`로 복사한다. 따라서 임의 시작점/반대 winding의 동형 ring도 같은 canonical geometry/hash를 가지면서 문·창/비교가 참조하는 wall ID를 순번 재생성하지 않는다. R3-A 정상 UI는 이 canonical 방향 확정 전 구조 요소 배치를 허용하지 않는다. import·복구 등 이미 구조 요소가 있는 edge를 반전해야 하는 예외 경로는 같은 트랜잭션에서 `newOffsetMm = wallLengthMm - oldOffsetMm - widthMm`으로 변환하고 범위·keep-clear를 재검증한다. 변환 뒤 범위를 벗어나면 자동 이동·삭제하지 않고 `closed_invalid`으로 남긴다.
- 결정: 폐합된 ring의 `선택 벽 길이 수정`은 R3-A에서 허용하지 않는다. 구조/가구가 없는 `closed_valid`를 포함해 폐합 상태에서는 벽 길이·방향을 직접 바꾸지 않고, 사용자는 명시적 `방 다시 열기`로 `drawing_open_chain`에 돌아간다. 이 동작은 기록된 closing wall을 제거하고 그 다음 edge부터 순서를 재구성하며, 남은 벽의 `draftWallId`와 기존 문/창·가구 레코드는 보존한다. open chain에서 길이를 바꾸면 그 wall의 끝점과 뒤따르는 꼭짓점을 순서형 목록에서 재계산한다. 재폐합 시 canonicalize·ID mapping·문/창 offset/keep-clear·모든 가구 polygon 검사를 다시 수행하며, 삭제 wall은 dangling, 범위 밖 구조/가구는 `closed_invalid`/`검토 필요`가 된다. 구조·가구는 재검증 완료 전 편집/공개할 수 없고 자동 이동·삭제하지 않는다.
- 결정: 다각형 Draft는 오류 상태를 보존해 복구할 수 있다. 신규 invalid segment와 명시 폐합 실패는 목록에 추가하지 않고 현재 입력을 유지한다. 폐합 뒤 벽 수정이 invalid geometry·dangling 구조·방 밖 가구를 만들면 기존 문/창/가구를 자동 이동·삭제하지 않고 `closed_invalid`/`검토 필요`로 표시하며 Draft 저장만 허용한다.
- 결정: Snapshot은 `snapshotSchemaVersion`과 tagged `geometry`를 가진다. v1은 `{version:1, kind:"RECTANGLE"}`, R3-A 후보 v2는 `{version:2, kind:"ORTHOGONAL_POLYGON", vertices}`다. Draft도 version/kind를 가지며 공개 시 그대로 고정한다. 읽기/검증/비교/프리뷰는 version decoder와 canonical boundary adapter를 사용하고, 알 수 없는 version은 `UNSUPPORTED_GEOMETRY_VERSION`으로 안전히 관측한다. 기존 v1을 제자리 변환하지 않으며 geometryVersion·schemaVersion은 hash에 포함한다.
- 결정: 3D는 MVP 작성·검증 경로에 넣지 않는다. R4-A는 Post 또는 Proposal 상세에서만 여는 **입체 배치 미리보기(높이 단순화)**다. 같은 Snapshot의 방 shell과 모든 가구 footprint의 기본 높이 prism을 보여 주며, 가구별 실제 높이·형상·자산, 문/창 세로 opening, 가림·통로·안전 판정, 원안/제안 3D 동시 비교는 R4-B 이후다. 2D가 기본이며 3D는 Snapshot을 변경하지 않는 `previewProfileVersion` 파생 projection이다.
- 결정: R4-A는 “오목한 방 형태와 가구의 상대 위치/회전을 더 빨리 이해”하는 가설만 검증한다. 실제 높이·시야·동선 적합성은 판단하지 않는다는 지속 고지를 제공한다. 대표 과업에서 위치/회전·오목 코너 이해 성공률 80% 이상, 2D 대비 완료 시간 10% 이상 악화 없음, 실제 높이로 오해한 비율 10% 미만을 통과해야 한다. 대표 지원 기기에서 첫 유의미 렌더 p75 3초 초과, 상호작용 p75 30fps 미만, context loss/메모리 오류가 기술 스파이크 기준을 넘으면 출시하지 않고 자동 2D 폴백한다.
- 결정: 제품은 게시물 중심 상담 구조를 유지한다. Comment/Proposal은 1:1 `Feedback` 헤더를 가지며 `receptionStatus(open|acknowledged|planned|declined)`, `statusRevision`, 변경 시각/변경자를 가진다. 이는 콘텐츠·Proposal 배치·원본 Snapshot과 독립적인 가변 수신 메타데이터다. Post 작성자는 effective public인 Feedback에 네 상태 중 어느 값으로든 재설정할 수 있고, 같은 값 재요청은 성공 no-op이다. `planned`는 반영 의향이며 자동 적용·새 Draft 생성·실제 반영 완료가 아니다. 한 Post에서 planned 수에는 제한이 없다. 상태 이력은 append-only audit으로 남긴다.
- 결정: Feedback 상태 변경은 `expectedStatusRevision`과 Idempotency-Key를 요구하는 원하는-최종-상태 PUT 의미다. 상태와 append-only event는 같은 트랜잭션에서 바뀌며, stale revision은 409, 동일 key 재시도는 같은 결과/event ID, 동일 상태 새 key는 no-op/event 추가 없음이다. Comment/Proposal 생성은 Feedback header 기본 `open`과 콘텐츠를 한 트랜잭션에서 만든다.
- 결정: reception status와 own visibility는 독립 축이다. `effectivePublic = parentPostEffectivePublic && ownAuthorWithdrawal 없음 && ownModerationTakedown 없음`이며 부모 회수는 자식 own visibility/reception을 바꾸지 않는다. Feedback/Post가 effective public이 아니면 상태 읽기/변경은 404다. withdraw/takedown/report도 Idempotency-Key를 쓰고, 안전 회수의 동일 actor 새 key 요청은 성공 no-op이다. 작성자 withdraw와 운영자 takedown 기록은 함께 보존되며 public API는 어느 경우나 404다.
- 결정: P0은 결과를 **기록하고 재확인할 수 있게** 할 뿐 작성자에게 전달 완료를 보장하지 않는다. 상태 badge/변경 시각은 Post 상세와 Proposal 상세의 안정 URL에 공개적으로 보이고, Post 상단은 상태별 Feedback 수와 필터를 제공하되 시간순 목록을 재정렬하지 않는다. 답글·멘션·알림 인박스는 P1이다.
- 이유: 비직사각형/3D를 즉시 CAD·실측 3D 편집기로 확장하지 않고도 실제 상담 가치를 검증하며, 피드백 수신·계획·미반영을 콘텐츠 불변성과 충돌 없이 기록한다.
- 영향 요구사항: FR-03~FR-05, FR-08~FR-12, FR-20~FR-22, NFR-01, NFR-03, NFR-07
- 후속: Designer와 Backend가 R3-A 상태기계/fixture, R4-A preview profile·성능/접근성, Feedback header/상태·가시성 계약을 각각 스파이크로 검토한다. 답글·알림의 운영/남용 정책은 P1 커뮤니케이션 태스크로 분리한다.

## DEC-009: 소유자 Draft 목록의 최근 수정 정렬

- 날짜: 2026-08-07
- 상태: Accepted
- 결정: 공개 목록과 일반 목록은 기존 `(createdAt DESC, id DESC)` 기준을 유지한다. 댓글/Proposal의 시간순과 상태 filter가 순서를 바꾸지 않는 원칙도 바꾸지 않는다. 다만 인증된 소유자의 `내 배치` Draft 목록(`ACTIVE`와 `PUBLISHED` filter 포함)은 미완성 작업 재진입 가치를 위해 `(updatedAt DESC, id DESC)`로 정렬한다.
- 결정: Draft 목록 cursor는 owner·filter에 묶인 서버 발급 불투명 list snapshot의 마지막 `(updatedAt, id)` tuple을 사용한다. 목록 조회 도중 저장/공개로 `updatedAt`이 바뀌어도 같은 cursor chain에서는 최초 membership/순서에 중복·누락이 없어야 하며, 새로고침은 새 snapshot으로 최근 수정 Draft를 첫 page에 반영한다. `updatedAt`은 성공한 ACTIVE 저장과 publish 전이에서만 갱신한다.
- 이유: 생성일 순서는 공개 콘텐츠와 일반 타임라인에 적합하지만, Draft 목록에서는 사용자가 방금 저장한 미완성 작업을 바로 찾는 것이 더 중요하다. 이 예외를 명시해 Backend cursor·인덱스와 UX 카드 순서가 어긋나는 것을 막는다.
- 영향 요구사항: FR-02, FR-12, NFR-04
- 후속: Designer는 TASK-002 목록 카드·cursor 문구를, Backend는 TASK-003 snapshot cursor/DTO/시험을 이 결정에 맞춘다. 공유 schema 구현은 Reviewer 재검토 뒤 단일 소유자 계약 조정에서 시작한다.

## DEC-010: TF-09-A pnpm workspace discovery bootstrap 소유권

- 날짜: 2026-08-07
- 상태: Accepted
- 결정: TF-09-A/TASK-005 Backend 단일 writer가 `pnpm-workspace.yaml`의 **최소 workspace discovery 설정**을 root/app/package manifest 및 `pnpm-lock.yaml`과 같은 bootstrap checkpoint에서 생성한다. 이 파일은 pnpm workspace discovery와 frozen install의 전제이므로 TF-01 이전에 존재해야 한다.
- 결정: TASK-005는 minimal package globs와 discovery 검증까지만 소유한다. 완료 handoff 뒤 TASK-006/TF-01이 같은 파일의 Turbo/CI에 필요한 workspace configuration을 인수·확장한다. 두 태스크는 동시에 파일을 수정하지 않으며, 인수 전에는 TASK-006이 `pnpm-workspace.yaml`을 변경하지 않는다.
- 이유: pnpm은 root workspace discovery에 `pnpm-workspace.yaml`이 필요하다. 이를 TF-01만 소유하면 TF-09-A의 clean install/workspace discovery 완료 조건이 선행 파일 없이 순환한다. 이 정정은 제품/API/도메인/보존 계약을 바꾸지 않고 bootstrap 실행 순서만 실현 가능하게 한다.
- 영향: TASK-005, TASK-006, TF-09-A→TF-01 handoff, workspace bootstrap 검증
- 승인 근거: 2026-08-08 Reviewer 긴급 검토에서 Blocker 0 / Major 0 / Minor 0으로 기술 실행 정정을 수용했고, 제품·계약 의미 변경이 없어 별도 Gmail 재승인은 불필요하다고 판정했다.
- 후속: TASK-005 최종 handoff에는 minimal YAML hash·두 package glob·6개 workspace discovery·clean/frozen install 증거를 남긴다. TASK-006 확장이 dependency resolution/lockfile에 영향을 주면 직접 lockfile을 수정하지 않고 TF-09 checkpoint로 반환한다. 구현 맵 변경은 Reviewer 승인 전 직접 반영하지 않는다.

## DEC-011: TF-09-A bootstrap exact version pin과 공급망 승인 범위

- 날짜: 2026-08-09
- 상태: Accepted
- 결정: TASK-005 TF-09-A bootstrap 기준선은 Node engine `>=24 <25`, pnpm `11.16.0`, Turborepo `2.10.7`, TypeScript `7.0.2`로 고정한다. 이 값은 root/app/package manifest와 pnpm-generated lockfile의 현재 단일 기준선이며, 검증 runtime은 Node `24.14.0`이다.
- 결정: 이 결정은 TF-09-A의 manifest/lockfile 공급망 기준선만 승인 범위로 삼는다. Node container/image의 정확한 patch/digest, Turbo/CI/compose 구성, 제품 code/API/domain 변경, provider account/secret은 TF-01 이후 별도 태스크·결정 범위다.
- 이유: 승인 기술 기반은 Node 24 LTS·pnpm·Turborepo·strict TypeScript 방향만 승인했으며, exact patch version은 별도 DEC와 Reviewer 승인을 요구한다.
- 검증 근거: Node 24.14.0/pnpm 11.16.0에서 manifest JSON 6개, root+5 workspace discovery, pnpm-generated lockfile SHA-256 `326a4b5cd2c2375b9705d56b7a8350311cd070c4662aeeefe646b741eabe19ef`, registry-enabled frozen install 및 warmed-state frozen offline drift 재확인이 기록돼 있다. cold-cache offline tarball 부재는 CI bootstrap 요구로 간주하지 않는다.
- 영향: TASK-005 승인 범위, TASK-006 시작 gate, TF-09 dependency checkpoint. pin 변경/lockfile 재생성/지원 Node major 변경은 새 DEC와 Reviewer 승인으로 반환한다.
- 후속: Reviewer가 Blocker/Major 0을 확인한 exact pin·lockfile 기준선을 사용한다.
- 과거 승인 근거: 2026-08-09 Gmail 승인 기록은 감사 이력으로 보존하되 이후 승인 게이트에는 사용하지 않는다.

## DEC-012: Reviewer 단일 최종 승인 게이트

- 날짜: 2026-08-09
- 상태: Accepted
- 결정: 모든 태스크는 Reviewer가 독립 검토에서 Blocker와 Major가 없음을 확인하면 최종 승인된다. 흐름은 `proposed → ready → in_progress → agent_review → approved → done`이며 수정이 필요하면 `changes_requested`로 반환한다.
- 결정: Gmail 승인 요청, 회신 판정, `user_approval` 상태와 승인 확인 자동화는 사용하지 않는다. 기존 이메일과 태스크별 `APPROVAL*.md`는 감사 이력으로만 보존한다.
- 이유: 사용자 지시에 따라 승인 지연을 줄이고 독립 Reviewer의 품질 게이트를 단일 승인 원본으로 삼는다.
- 영향: AGENTS.md, 역할 설정, 태스크 템플릿, docs 승격, 구현·결정 승인 흐름

## DEC-013: TASK-009 pnpm build-script `allowBuilds` remediation 소유권

- 날짜: 2026-08-09
- 상태: Accepted
- 결정: TASK-009 remediation 동안 Backend single writer가 `pnpm-workspace.yaml`의 supply-chain `allowBuilds` policy만 수정한다. 최소 정책은 `esbuild: true`, `protobufjs: false`, `ssh2: false`, `cpu-features: false`다.
- 결정: 이 임시 소유는 root/app/package manifest, `pnpm-lock.yaml`, 제품 source, Turbo/CI/compose 또는 다른 workspace YAML 설정을 포함하지 않는다. TASK-009 Reviewer 승인·완료 handoff 뒤 `pnpm-workspace.yaml` ownership은 TASK-006/TF-01 foundation owner에게 반환된다.
- 이유: pnpm build-script approval gate를 명시적으로 제한해 required dependency build와 차단 dependency를 감사 가능하게 하되, remediation 중 TASK-006과 TASK-009의 동시 writer 충돌을 막는다.
- 영향: TASK-009 Reviewer Major remediation, TASK-006 handoff, TASK-007 dependency-consuming verification
- 후속: Backend는 exact policy만 반영해 Reviewer 재검토를 요청한다. Reviewer가 정책·single writer·ownership return을 확인하기 전 TASK-007은 재개하지 않는다.

## DEC-014: Public child-list cursor continuation membership

- 날짜: 2026-08-10
- 상태: Accepted
- 결정: P0 public Comment/Proposal child list는 **옵션 A live keyset continuation**을 사용한다. cursor는 parent post, child resource kind, 정규화된 receptionStatus filter와 마지막 `(createdAt,id)` tuple에 bind하고, continuation은 요청 시점의 effective-public row 중 tuple 뒤의 항목을 읽는다. 뒤에 생성된 row는 다음 page에 나타날 수 있고 새로 hidden 된 row는 즉시 제외되며, prior-page tuple은 다시 반환하지 않는다.
- 문제: `GET /posts/{postId}/comments`와 `/proposals`는 `(createdAt ASC,id ASC)` 정렬·opaque cursor·effective-public 필터를 승인했지만, page 1 뒤 새 child가 생성되거나 기존 child가 숨겨질 때 continuation membership을 명시하지 않았다. TASK-010 `PREAD-10`이 이 의미를 TF-03 수용 기준으로 요구한다.
- 옵션 A (권고): **live keyset continuation**. cursor는 parent post, child resource kind, receptionStatus filter, 마지막 `(createdAt,id)` tuple에 bind한다. continuation은 요청 시점에 effective public이고 tuple이 cursor 뒤인 row를 반환한다. 따라서 뒤에 생성된 row는 다음 page에 나타날 수 있고, 새로 hidden 된 row는 즉시 제외된다. tuple 비교로 prior-page duplicate를 막고, refresh는 현재 목록을 다시 읽는다.
- 옵션 B: **frozen membership snapshot**. 첫 page가 public child ID membership을 단기 저장하고 cursor chain은 그 snapshot을 읽는다. 새 row는 refresh까지 보이지 않되, snapshot에 있던 row가 hidden 되면 public API 404 원칙에 따라 continuation에서도 제외한다. snapshot lifecycle/storage와 depleted page semantics를 추가로 정해야 한다.
- 옵션 C: **repeatable snapshot/read transaction**. cursor chain 동안 repeatable-read view를 유지한다. 공개 API의 무상태 cursor·긴 트랜잭션/자원 보존·즉시 hidden 경계와 충돌 가능성이 있어 P0에는 권고하지 않는다.
- 권고 이유: owner Draft 목록만 DEC-009에서 명시적 frozen membership을 필요로 한다. 공개 child-list에는 같은 저장 상태를 추가하지 않고, P0의 즉시 withdrawal/takedown 404 경계와 chronological keyset pagination을 함께 지키려면 옵션 A가 가장 작고 일관된다.
- 영향: TASK-010 `PREAD-10`, TASK-011 TF-03 cursor/repository/API tests, TASK-014/TF-07 public list 소비 검증
- 판정: 2026-08-10 Reviewer가 옵션 A를 승인했다. 옵션 B는 public child list에 별도 membership storage/lifecycle을 도입하고, 옵션 C는 무상태 cursor·즉시 hidden·bounded transaction 경계와 충돌하므로 P0에서 채택하지 않는다. 이 결정은 continuation semantics만 확정하며 TASK-010 catalog 자체를 승인하지 않는다. `PREAD-10`은 TASK-010의 남은 finding이 해결되고 Reviewer가 catalog를 승인한 뒤에만 승인 ID·CI PASS·TASK-011 completion evidence가 된다.

## DEC-015: TF-08 AWS Seoul topology and safety boundary

- 날짜: 2026-08-10
- 상태: Accepted
- 결정: P0/공개 베타 기본 topology는 AWS `ap-northeast-2`의 private API·PostgreSQL·Redis와 하나의 same-origin hostname이다. CloudFront global 처리와 `us-east-1` CloudFront certificate/WAF control plane은 허용한다. public beta는 PostgreSQL Multi-AZ와 Redis primary/replica failover를 요구한다.
- 결정: P0에서는 CloudFront standard log, WAF traffic log, WAF sampling 등 raw client IP를 포함할 수 있는 edge/WAF 기록을 비활성화한다. canonical client address는 client-controlled `X-Forwarded-For`가 아니라 CloudFront 생성 address header만 private origin trust boundary에서 엄격히 검증하며, 부재/오류/신뢰 경계 오류는 anonymous safety command를 503으로 fail-closed한다.
- 결정: Redis rate reservation state의 restart/failover loss 또는 안전한 quota bound 검증 불능은 Comment/Proposal/Report 신규 명령을 503으로 fail-closed한다. 이 상태는 PostgreSQL product truth 또는 audit을 대체하지 않는다.
- 제약: 계정 생성, secret 입력, vendor 계약, DNS/certificate 발급, live deployment는 이 결정으로 승인되지 않는다. 예산, RPO/RTO·backup retention, OQ-05 retention, domain ownership, OIDC/challenge vendor terms는 구현/출시 전 운영 입력으로 기록한다.
- 근거: TASK-020 planner proposal 및 Backend feasibility, Reviewer Blocker 0 / Major 0.
- 영향: TF-08 edge/proxy/privacy, recovery/migration, Redis/secrets operations, release/observability evidence.
