# MVP 접근성 명세

- Task: `TASK-20260807-002-design-ux`
- Target: WCAG 2.2 AA를 구현·검증 목표로 사용한다. 이 문서는 준수 인증이 아니라 개발 수용 기준이다.
- Status: Figma `11 / Accessibility annotations`와 동기화 완료; `agent_review`
- Scope: F1~F5, 공개 확인, withdraw/report, compact/medium/wide
- Related: FR-01~15, FR-20, NFR-03

## 1. 기본 원칙

1. Canvas를 보거나 정밀 포인터를 쓸 수 없어도 목록·속성 패널로 동일한 선택, 이동, 회전, 값 판독을 완료한다.
2. 색, 위치, 애니메이션만으로 선택·충돌·저장·Feedback 상태를 전달하지 않는다.
3. 페이지 확대/텍스트 확대에서 정보와 실행 제어를 숨기지 않는다. Canvas 자체가 축소되더라도 동일 데이터는 텍스트로 남는다.
4. 비동기 갱신은 초점을 강제로 빼앗지 않고, 사용자에게 필요한 결과만 live region으로 알린다.
5. 위험하거나 불변인 공개 행동은 결과를 행동 전에 설명하고 취소·복구 경계를 명시한다.

## 2. 문서 구조와 랜드마크

| 영역 | semantic contract |
|---|---|
| App header | `header`; 서비스 링크와 현재 사용자 메뉴는 `nav`로 분리 |
| 화면 제목 | 페이지당 하나의 `h1`; route 전환 후 programmatic focus(`tabindex=-1`) |
| 편집기 목록 | `aside aria-labelledby`; 구조·가구는 각각 `h2`와 `ul` |
| Canvas 영역 | `section aria-labelledby`; 내부 그래픽은 보조 표현이며 텍스트 설명과 연결 |
| 속성 | `section` 또는 `form`; 선택 객체 이름을 `h2`에 포함 |
| 오류 요약 | 제출 뒤 `role=alert`가 아닌 focusable summary; 항목은 실제 field/object로 이동 |
| 저장 상태 | `role=status`, `aria-live=polite`, `aria-atomic=true` |
| 주요 오류 | 사용자 행동 직후 복구가 필요한 실패만 `role=alert`; 반복 재렌더 시 재발표 금지 |
| Comment/Proposal | 각 항목 `article`; heading에 종류·작성자 대체명·시간 연결 |
| Feedback filter | 단일 선택이 아니므로 실제 checkbox group 또는 toggle buttons `aria-pressed` |
| 비교 | 시각 Canvas 뒤에 실제 table 또는 구조화 list; Canvas 없이 값 판독 가능 |
| dialog | native `dialog` 또는 동등한 modal dialog pattern; 제목/설명 연결 |

## 3. 초점 순서

### 3.1 Wide editor

`Skip link → App header → h1/저장 상태 → 구조 목록 → 가구 목록 → Canvas toolbar → Canvas 설명 → 속성 form → 이슈 요약 → 저장 → 공개 → 나가기`

- Canvas 안의 개별 가구를 모두 Tab stop으로 만들지 않는다. 가구 목록의 각 행이 선택 button이고 Canvas는 현재 선택을 시각 동기화한다.
- 선택 후 속성 패널로 자동 초점 이동하지 않는다. 사용자가 계속 방향키로 이동할 수 있도록 선택 button에 초점을 유지한다.
- 오류 요약 링크가 가구를 선택하면 해당 가구 행로 초점을 이동하고 Canvas/속성도 동기화한다.
- ACTIVE Draft의 각 구조/가구 행은 선택 button과 대상명이 포함된 별도 delete button을 가진다. 삭제 확인 뒤 행이 제거되면 초점은 다음 행 → 이전 행 → `tabindex=-1`인 해당 목록 heading 순이다. 빈 목록에서는 heading 다음의 추가 button이 바로 이어진다.

### 3.2 Compact editor

`Skip link → header → h1/상태 → Canvas toolbar → Canvas 설명 → bottom sheet trigger → sheet tabs/sections → sticky 저장/공개`

- bottom sheet가 modal full-height일 때만 배경을 inert 처리하고 초점을 sheet 안에 가둔다.
- half/inline sheet는 modal이 아니며 문서 초점 순서를 유지한다.
- sheet를 닫으면 열었던 trigger로 초점을 돌린다.

### 3.3 Post/Proposal detail

`h1 → 메타/안전 menu → 원본/제안 Canvas toolbar → 텍스트 가구 목록 → Feedback summary/filter → Proposal 목록 → Comment 목록 → Comment form`

- 상태 변경 성공 뒤 해당 Feedback의 상태 control에 초점을 유지한다.
- 댓글 생성 성공 뒤 새 댓글로 초점을 옮기지 않는다. `댓글이 목록 끝에 추가되었습니다`를 polite status로 알린다.

### 3.4 Comparison

- Wide: `h1 → 복귀 → camera controls → 원본 Canvas 설명 → 제안 Canvas 설명 → 변경 summary → 변경 table`.
- Compact: `h1 → tablist(원본/제안) → 현재 tabpanel Canvas → camera controls → 변경 summary → 변경 list/table`.
- 변경 행의 `가구 보기`는 현재/양쪽 Canvas를 강조하고 scroll/pan하지만 초점은 행 button에 유지한다.

## 4. 키보드 조작

| context | key | result |
|---|---|---|
| 전체 | `Tab`, `Shift+Tab` | interactive control 순차 이동 |
| 가구 행 | `Enter`/`Space` | 가구 선택, Canvas/속성 동기화 |
| ACTIVE 구조/가구 행 `삭제` button | `Enter`/`Space` | 대상명이 포함된 삭제 확인 dialog 열기 |
| 선택 가구 | `Arrow` | Canvas 기준 10 mm 이동 |
| 선택 가구 | `Shift+Arrow` | Canvas 기준 100 mm 이동 |
| 진행 중 pointer/keyboard 조작 | `Escape` | 현재 조작 시작점으로 취소; 선택/초점 유지 |
| 회전 | 명시 button `오른쪽으로 90° 회전` | button activation으로 회전; 문자 단축키만 제공하지 않음 |
| Canvas camera | zoom out/in, 화면에 맞춤 button | 저장 좌표 변경 없음 |
| tablist | `ArrowLeft/Right`, `Home/End` | 원본/제안 tab 이동 및 활성화; tab pattern 준수 |
| menu | `ArrowUp/Down`, `Home/End`, `Escape` | Feedback/안전 menu 탐색·닫기 |
| dialog | `Tab`, `Shift+Tab`, `Escape` | dialog 내부 순환; destructive submit 중 Escape 차단 여부를 진행 문구로 설명 |

- `Delete`/`Backspace` 단축키는 P0 필수가 아니며 제공하더라도 명시 delete button과 같은 확인 dialog를 거쳐야 한다. 입력 field에서 누른 키는 객체 삭제로 처리하지 않는다.
- Proposal/PUBLISHED/read-only 표면은 delete button과 객체 삭제 단축키를 노출하거나 announce하지 않는다.

### 이동 경계·충돌

- 방향키 이동은 유효성에 관계없이 Draft/Proposal의 transient 위치를 갱신한다. Draft 저장은 가능하고 공개는 불가하다.
- 방 경계를 넘거나 충돌하면 마지막 유효 위치로 자동 복귀하지 않는다. 현재 정수 좌표와 충돌을 알려 사용자가 반대 방향으로 복구한다.
- 동일 키의 key repeat 중에는 매 step을 읽지 않는다. keyup 또는 300 ms 정지 뒤 `침대, x 1210 mm, y 840 mm. 책상과 겹침.`처럼 한 번 발표한다.

## 5. Canvas 대체 표현

### 가구 행 accessible name

`<이름>, x <값> 밀리미터, y <값> 밀리미터, <회전>도, <정상|충돌 n건>`

예: `침대, x 1200밀리미터, y 800밀리미터, 90도, 책상과 충돌`.

### 구조 요소

`<문|창>, <위|오른쪽|아래|왼쪽> 벽, 시작점에서 <offset>밀리미터, 폭 <width>밀리미터, 보호영역 깊이 800밀리미터`.

- keep-clear는 반투명 색뿐 아니라 dash/pattern 경계와 `보호영역` label을 사용한다.
- Canvas 설명은 `이 도면은 보조 시각화입니다. 같은 값과 조작은 가구 목록과 속성에서 사용할 수 있습니다.`를 제공한다.
- ACTIVE 행의 select button accessible name은 위 요약을 사용하고 delete button은 `위쪽 벽 문 삭제`, `침대 삭제`처럼 action과 대상을 함께 읽는다. `삭제`만 반복되는 이름을 사용하지 않는다.

### 비교 table

필수 column:

1. 가구
2. 변경 상태
3. 원본 x / y / 회전
4. 제안 x / y / 회전
5. 가구 보기 action

`이동+회전`을 동시에 표현할 수 있으며, `변경 없음` 행도 숨기지 않는다. 좌표 단위는 column header 또는 각 cell accessible name에서 한 번 이상 명확히 한다.

## 6. Live region 문구

| event | politeness | sample |
|---|---|---|
| 객체 선택 | polite | `침대를 선택했습니다. x 1200, y 800밀리미터, 90도.` |
| 이동 종료 | polite, throttled | `침대가 x 1210, y 800밀리미터로 이동했습니다.` |
| 충돌 발생 | assertive once | `침대가 북쪽 문 보호영역과 겹칩니다. 공개할 수 없습니다.` |
| 충돌 해소 | polite | `침대 충돌이 해결되었습니다.` |
| 객체 삭제 | polite | `침대를 삭제했습니다. 저장 전 실행 취소할 수 있습니다.` |
| 삭제 후 issue 갱신 | polite, 삭제 발표와 한 문장으로 결합 | `침대를 삭제했습니다. 문제 2개가 해결되었고, 문제 1개가 남았습니다.` |
| 삭제 실행 취소 | polite | `침대를 복원했습니다.` |
| 저장 시작 | polite | `저장 중입니다.` |
| 저장 성공 | polite | `오후 3시 24분에 저장했습니다.` |
| 저장 실패 | assertive | `저장하지 못했습니다. 입력은 유지되었습니다.` |
| 공개 성공 | route focus | 새 Post h1 focus + `공개했습니다.` status |
| 댓글 성공 | polite | `댓글이 목록 끝에 추가되었습니다.` |
| Feedback 성공 | polite | `이 피드백을 반영 예정으로 표시했습니다.` |
| Feedback 409 | assertive | `다른 화면에서 상태가 변경되었습니다. 최신 상태는 확인함입니다.` |
| report 성공 | polite | `신고를 접수했습니다.` |
| withdraw 성공 | route/section focus | `공개를 중단했습니다.`; 제거 뒤 논리적 heading으로 focus |

## 7. 오류와 검증

- 필드 오류는 input의 `aria-describedby`로 helper와 error를 연결하고 `aria-invalid=true`를 설정한다.
- 오류 요약은 제출 시 첫 focus 대상이다. 각 링크는 label까지 포함해 `가구 1, 폭: 100~10,000 mm로 입력하세요`처럼 읽는다.
- Canvas conflict는 `data-object-id` 등 구현 식별자로 목록/속성/요약을 연결하되 내부 서버 ID를 사용자 문구로 노출하지 않는다.
- 객체 삭제 직후 room/structure/furniture 전체 geometry를 다시 검사한다. 제거된 ID의 오류 연결을 폐기하고, 남은 오류의 `aria-describedby`·행 badge·Canvas 표시·요약 link를 같은 렌더에서 갱신한다.
- 마지막 가구 삭제는 오류가 아니라 허용된 dirty Draft 상태다. `가구를 1개 이상 추가하세요`를 issue summary에 추가하고 저장은 허용하되 공개는 비활성화한다.
- 저장 실패/409에서는 삭제가 반영된 로컬 document와 모든 다른 입력을 유지한다. 오류 요약은 삭제된 control로 연결하지 않고 남은 field 또는 저장 banner에 연결한다.
- 404는 `찾을 수 없거나 접근할 수 없습니다` 하나의 문구를 사용한다. Draft 존재, 회수, 운영 조치 여부를 구분하지 않는다.
- 429는 `잠시 후 다시 시도해 주세요`와 서버 `Retry-After` 기반 시각을 제공한다. countdown만으로 상태를 전달하지 않는다.
- request ID는 접을 수 있는 `문제 해결 정보` 안에 text로 제공하고 복사 button에 accessible name을 둔다.

## 8. Dialog 규칙

1. 열릴 때 제목으로 접근 가능한 이름을 제공하고 첫 초점은 설명 또는 안전한 secondary action에 둔다.
2. 닫힐 때 원래 trigger로 복귀한다. trigger가 제거된 경우 가장 가까운 section heading으로 이동한다.
3. 공개 확인은 checkbox label 전체가 클릭 가능하고, 두 check가 모두 true일 때만 final submit을 활성화한다.
4. withdraw는 결과와 P0 복원 불가를 제목 다음에 둔다. Post 회수는 자식 콘텐츠도 숨겨진다는 경고를 추가한다.
5. report 성공은 dialog를 닫고 trigger에 초점을 돌린 뒤 status로 알린다. 신고만으로 콘텐츠가 즉시 숨겨진다고 말하지 않는다.
6. 동일 Proposal dialog는 `취소`와 `설명만으로 제안`을 제공하고 취소 시 입력·초점을 제안 설명으로 복귀한다.
7. ACTIVE Draft 객체 삭제 dialog의 이름은 `<대상>을 삭제할까요?`다. 첫 초점은 `취소`, 확인은 `삭제`이며 취소/Escape는 원래 trigger로 복귀한다.
8. 삭제 확인 뒤 원래 trigger는 DOM에서 제거되므로 초점을 되돌리지 않는다. 다음 행 → 이전 행 → `tabindex=-1`인 목록 heading 순서로 이동하고, `삭제했습니다` status 뒤 10초 동안 keyboard 접근 가능한 `실행 취소`를 제공한다.

## 9. 반응형·확대·터치

- 320 CSS px에서 page-level horizontal scroll 없이 모든 필수 control을 사용한다. Canvas 내부 pan은 허용하되 문서 가로 스크롤과 구분한다.
- 200% text zoom에서 sticky action이 내용이나 OS 키보드를 덮지 않는다. 공간 부족 시 sticky를 문서 흐름으로 전환한다.
- 400% browser zoom에 해당하는 reflow에서는 wide/medium이 compact 구조로 전환한다.
- pointer target은 최소 24×24 CSS px, 터치 핵심 실행 target은 44×44 CSS px 이상으로 한다. 인접 destructive/primary action 사이 간격은 최소 8 px다.
- drag는 유일한 방법이 아니다. 숫자 x/y 입력과 방향키/명시 이동 control을 제공한다.
- one-finger selected-object drag와 empty-canvas pan을 구분한다. zoom은 pinch와 무관하게 button으로 가능하다.
- 삭제는 swipe/long-press에 의존하지 않는다. compact bottom sheet의 행/Inspector에 44×44 CSS px 이상의 `삭제` button을 두고 확인 dialog와 `실행 취소` status action도 동일 target 크기를 유지한다.

## 10. 색·텍스트·모션

- 일반 텍스트 대비 4.5:1, 큰 텍스트 3:1, UI component/focus indicator 3:1 이상을 목표로 한다.
- focus indicator는 최소 2 CSS px 외곽선과 인접 색 대비 3:1을 사용하며 clipping하지 않는다.
- status palette는 label/icon/border를 함께 사용한다. planned/declined를 green/red만으로 구분하지 않는다.
- 시스템 `prefers-reduced-motion`에서 Canvas 이동 보간, dialog/tonal animation을 제거하거나 100 ms 이하 단순 fade로 줄인다.
- spinner는 text label을 동반한다. 자동 반복 애니메이션은 5초 이상 지속되면 중지 가능한 대체를 둔다.
- Figma 기준 font는 한글 glyph를 검증한 `Noto Sans KR` Regular/Medium/Bold다. 웹 구현은 동등한 metric과 CSS fallback을 포함하며 font load 실패가 정보 손실을 만들지 않아야 한다.

## 11. 단위와 숫자

- editable canonical 단위는 `mm`다. input label 또는 suffix에 단위를 포함하고 placeholder에만 의존하지 않는다.
- 방 폭/깊이는 helper로 `3,200 mm · 약 3.2 m`처럼 생활 단위를 보조 표시한다. 서버 전송값은 정수 mm다.
- x/y/가구 치수는 숫자 input과 별도 suffix text를 사용한다. 천 단위 구분은 read-only 표시에서만 사용하며 input raw value에는 넣지 않는다.
- 회전은 `0°, 90°, 180°, 270°` label로 표시하고 screen reader에는 `90도`로 읽히게 한다.
- 글자 수는 서버 기준 Unicode code point 수를 `<현재>/<한도>`로 제공하고 textarea와 연결한다. 사용자 눈에 보이는 글자와 차이가 날 수 있는 조합 문자는 서버 오류가 최종 기준이며 입력을 잃지 않는다.

## 12. 수동 수용 시나리오

### A11Y-01 F1 키보드/낭독기

빈 Draft 생성 → 방/문/가구 값 입력 → 가구 목록 선택 → 방향키 10 mm 이동 → 회전 button → 의도적 충돌 확인 → 가구 삭제 dialog 취소 → 다시 삭제·초점 fallback·실행 취소 → 문 삭제·issue/publishable 갱신 → 숫자 입력으로 남은 오류 해소 → 저장 → 공개 확인 → Post h1 도달.

합격: Canvas를 보지 않고 이름·x/y·회전·충돌·삭제 영향·복구·저장/공개 결과를 판독한다. 삭제 뒤 초점이 제거된 DOM이나 body로 빠지지 않고, Proposal/read-only 화면에는 삭제 control이 없다.

### A11Y-02 F1 터치만

390×844 viewport에서 가구 선택/drag, 빈 Canvas pan, zoom button, bottom sheet 속성 입력, 가구와 문 삭제 확인/실행 취소, 저장/공개를 완료한다.

합격: 선택·삭제·실행 취소가 모두 44 px target이며 swipe/long-press 없이 완료되고, 페이지 가로 스크롤이 없으며 OS 키보드가 action을 가리지 않는다.

### A11Y-03 F3 키보드/낭독기

Post에서 Proposal 시작 → 원본 구조 read-only 확인 → 가구 이동/회전 → 설명 입력 → 동일 배치 confirm 분기 → 공개.

합격: 구조 변경 제어가 없고 입력 보존·오류 복구가 가능하다.

### A11Y-04 F4 비교

변경 table에서 각 가구의 원본/제안 좌표·회전·상태를 읽고, 가구 보기로 Canvas 강조 후 Post로 복귀한다.

합격: Canvas 없이 moved/rotated/unchanged 전체를 이해한다.

### A11Y-05 F5 Feedback

Post 작성자가 Comment 상태를 open→planned로 바꾸고, 409 최신 상태를 확인한 뒤 declined로 다시 설정한다.

합격: 상태를 색 없이 읽고, 성공/충돌 발표 뒤 control 초점이 유지된다.

### A11Y-06 안전 흐름

비로그인 방문자가 신고 dialog를 완료하고, 콘텐츠 작성자가 공개 중단 dialog에서 `기타`를 선택해 빈 note 오류를 확인한 뒤 500 code points 이하 note로 완료한다.

합격: challenge/오류/성공이 판독되고 destructive 결과가 실행 전에 설명된다. OTHER note의 필수·counter·오류가 textarea와 연결되고 실패 시 입력이 보존된다.

## 13. 자동·수동 검증 경계

자동화 대상:

- landmark/heading/label/dialog name, focusable disabled misuse, contrast token, `aria-*` 연결, 320 px overflow, keyboard smoke.

반드시 수동 검증:

- 실제 screen reader 발표 순서, 삭제 뒤 초점 fallback과 live region 중복, Canvas↔목록/Inspector/issue 동기화, touch drag/pan/삭제 경로, OS keyboard와 sticky action, 200/400% zoom, destructive dialog 이해도.
