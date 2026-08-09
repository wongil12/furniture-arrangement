# MVP UX 명세

- Task: `TASK-20260807-002-design-ux`
- Status: 문서 Major와 Figma `00`~`11` 동기화 완료; `agent_review`
- Product baseline: 승인된 `docs/product/*`, DEC-002~008
- Backend alignment: `TASK-20260807-003-backend-contract`의 API/권한/안전 계약
- Scope: F1 Draft·공개, F2 Post·Comment, F3 Proposal, F4 비교, F5 Feedback 결정 기록, 공개 확인·withdraw·report

## 1. UX 목표와 비목표

### 목표

1. 사용자가 불완전하거나 충돌 중인 배치를 잃지 않고 Draft로 보존한다.
2. 포인터·터치·키보드·보조기술이 같은 정수 mm 위치와 90° 회전을 만든다.
3. Post·Proposal의 불변성과 공개 범위를 행동 전에 이해시킨다.
4. 원본과 Proposal 차이를 Canvas와 텍스트 표 모두로 비교한다.
5. Post 작성자가 Comment/Proposal에 대한 수신·결정을 기록하고, 방문자는 안정 URL에서 재확인한다.
6. 공개 콘텐츠 신고와 작성자 공개 중단을 내용 수정과 구분한다.

### 비목표

- Core MVP에서 비직사각형 방, 3D, undo/redo, 답글, 알림, Proposal 자동 적용을 화면에 노출하지 않는다.
- 문/창 keep-clear는 안전/법규 보장이 아니다.
- Feedback `planned`는 실제 반영 완료가 아니며 결과 전달을 보장하지 않는다.

## 2. 정보 구조

```text
내 배치
├─ ACTIVE Draft → 편집기 → 저장 / 공개
└─ PUBLISHED Draft → Public Post 링크

Public Post
├─ 원본 Snapshot + 가구 목록
├─ Feedback 요약/필터
├─ Proposal 목록 → Proposal 상세 → 원본 비교
└─ Comment 목록 + 작성

작성자 안전 행동
├─ 내 Post/Comment/Proposal 공개 중단
└─ 모든 공개 객체 신고
```

### Global navigation

- 인증 사용자 primary nav: `내 배치`.
- 공개 공유 URL 방문자는 서비스 홈이 없어도 Post를 읽을 수 있다.
- 편집기에서 App logo보다 `내 배치로`가 먼저 발견되는 back action이다.
- 로그인 전이는 별도 인증 구현에 맡기되 `returnTo`, 의도한 action, 메모리 입력을 유지한다.

## 3. 시각·콘텐츠 기준

### 톤

- 편집 오류는 잘못을 탓하지 않고 대상·이유·다음 행동을 말한다.
- 안전 행동은 모호한 `삭제` 대신 `공개 중단`을 쓴다.
- Proposal/Feedback에는 `채택` 대신 `반영 예정`을 쓴다.

### 사용자 단위

- 모든 editable field의 canonical 단위는 `mm`다.
- 방 치수는 helper로 m를 병기한다: `3,200 mm · 약 3.2 m`.
- 위치·가구 치수는 mm만 편집하고 read-only summary에서는 천 단위 구분을 허용한다.
- input은 정수만 허용하며 소수·음수·지수 표기·단위 문자를 field error로 처리한다.

### 상태 색상 의미

색 값은 구현 디자인 토큰에서 확정하되 의미는 다음과 같다.

| 의미 | label/icon 필수 | 예 |
|---|---|---|
| 정보 | info icon + text | 저장됨, 읽기 전용 |
| 성공 | check + text | 공개 완료, 신고 접수 |
| 주의 | triangle + text | invalid Draft, planned 설명 |
| 오류 | error icon + text/pattern | 충돌, 저장 실패 |
| 위험 행동 | destructive label | 공개 중단 |

## 4. 반응형 레이아웃

### compact 320~767

- page padding: 16 px, 320 px에서는 12 px까지 축소 가능.
- 편집기 순서: header → 저장/유효 상태 → Canvas → camera toolbar → object/inspector bottom sheet → issue summary → sticky actions.
- Canvas 높이: `clamp(280px, 45vh, 440px)`. OS keyboard 표시 때 280 px 미만이면 문서 흐름으로 줄이고 sheet를 full-height로 전환한다.
- bottom sheet tabs: `가구`, `구조`, `속성`, `문제`. 선택 객체가 있으면 `속성` badge를 강조하되 자동 tab 전환하지 않는다.
- sticky action은 safe-area padding을 포함한다. 200% text zoom/키보드에서 겹치면 sticky를 해제한다.
- 비교는 원본/제안 tab 하나의 Canvas만 렌더하고 camera state를 공유한다.

### medium 768~1023

- 24 px page padding.
- 편집기: Canvas `minmax(424px,1fr)` + inspector 300 px, gap 16 px. 객체 목록은 inspector 첫 tab.
- 비교: 실제 Canvas 영역이 각각 420 px 이상이면 2열, 아니면 compact tab 규칙. CSS viewport 폭만으로 무리하게 2열을 강제하지 않는다.

### wide 1024+

- 24~32 px page padding, content max width 1600 px.
- 편집기: object rail 240 px + Canvas min 424 px/flex + inspector 280 px, gap 16 px.
- Post: 본문/원본 `minmax(0,2fr)` + Feedback rail `minmax(320px,1fr)`.
- 비교: 같은 크기 Canvas 2개, camera control은 공통 toolbar 하나를 쓴다.

## 5. F1 — 내 배치와 Draft 편집

### 5.1 내 배치 목록

#### ready

- 상단 h1 `내 배치`, primary `새 배치`.
- filter: `작업 중`, `게시됨`, `전체`; URL query와 동기화.
- Draft card: 상태, 방 치수/가구 수, 마지막 저장 시각, `계속 편집`.
- PUBLISHED Draft card: `게시됨`, Post 제목/시각, `게시물 보기`; 편집 CTA 없음.
- 내 Draft 목록의 최신순과 cursor tuple은 `(updatedAt DESC,id DESC)`로 고정한다. 성공 저장 또는 공개된 Draft는 최근 수정 작업으로 첫 page에 다시 나타날 수 있다. 공개·일반 목록의 `(createdAt DESC,id DESC)` 기준은 이 목록에 적용하지 않는다.
- 20개 뒤 `다음 항목 불러오기`. cursor는 owner/filter에 묶인 list snapshot의 마지막 `updatedAt,id`를 나타내는 서버 불투명 값이며 Frontend가 재구성하지 않는다. 같은 cursor chain은 중간 저장에도 최초 목록의 중복·누락 없이 유지하고, 사용자가 새로고침하면 최근 수정순 새 snapshot을 받는다.

#### 목록 item 소비 계약

`GET /drafts`는 전체 `DraftDocument`를 내려주거나 카드마다 추가 조회하게 하지 않고, 다음 두 종류의 discriminated item을 한 page에서 반환해야 한다.

| `kind` | 카드 렌더에 필요한 필드 | UI 사용 |
|---|---|---|
| `ACTIVE_DRAFT` | `draftId`, `state: ACTIVE`, `createdAt`, `updatedAt`, `revision`, `room: {widthMm, depthMm} \| null`, `furnitureCount` | 방 미입력 또는 치수, 가구 수, 마지막 저장 시각, `/drafts/:draftId` 링크 |
| `PUBLISHED_DRAFT` | `draftId`, `state: PUBLISHED`, `createdAt`, `publishedPost: {postId, title, publishedAt}` | Post 제목·게시 시각, `/posts/:postId` 링크; 편집 CTA 없음 |

- 응답 page는 `items`와 nullable `nextCursor`를 포함한다. `kind`와 `state`가 맞지 않거나 PUBLISHED의 `publishedPost`가 없으면 해당 카드만 `항목 정보를 불러오지 못했습니다`로 처리하고 목록 전체를 잃지 않는다.
- ACTIVE의 `room=null`은 정상적인 불완전 Draft이며 `방 크기 미입력`으로 표시한다. `furnitureCount=0`도 정상 값이다.
- 이 표는 TASK-003 `BE-MAJ-01`의 Frontend 소비 요구다. Backend wire 이름이 달라져도 의미·필수성·N+1 없는 단일 page 응답과 `(updatedAt DESC,id DESC)` Draft 정렬은 동일해야 한다.

#### empty/loading/error

- empty: `아직 저장한 배치가 없습니다.` + `새 배치`.
- loading: h1/CTA는 보이고 card skeleton만 표시.
- list error: 새 Draft CTA는 유지하고 `목록을 불러오지 못했습니다` + 재시도.

### 5.2 빈 Draft와 구조

- 새 Draft 생성 성공 즉시 `/drafts/:id`로 이동한다.
- 첫 inspector는 `방`이며 폭/깊이 입력을 요구하지만 저장은 항상 가능하다.
- 방: 1,000~20,000 mm; helper에 m 병기.
- 구조: 문/창 각각 0~4개. `종류`, `벽`, `시작 오프셋`, `폭`.
- 벽 label은 Canvas 기준 `위/오른쪽/아래/왼쪽`이고 offset 증가 방향 helper를 제공한다.
- keep-clear 800 mm는 hatch/dash + label로 보이며 `실제 안전 여유를 보장하지 않습니다` helper를 둔다.

### 5.3 가구 생성과 선택

- 가구 0개 Canvas empty: `가구를 추가하면 배치를 시작할 수 있습니다` + `가구 추가`.
- 가구 form: 이름(필수/100), 폭·깊이(100~10,000 mm), 메모(선택/500).
- 생성 위치는 클라이언트가 유효한 첫 위치를 보장할 수 없으면 `(0,0)`을 임의 확정하지 않고 `위치를 정해 주세요` 상태로 추가한다. 사용자 숫자 입력 또는 Canvas placement로 좌표가 생긴다.
- 목록 선택과 Canvas tap/click은 같은 selected ID를 갱신한다.
- 선택 표시는 2 px 이상 outline + handles가 아닌 명시 toolbar/속성으로 제공된다.

### 5.4 ACTIVE Draft 객체 제거

#### 범위와 control

- ACTIVE Draft 소유자만 가구·문·창을 제거할 수 있다. 방 자체, PUBLISHED Draft, Public Snapshot/Post, Proposal 편집기에는 이 control을 제공하지 않는다.
- 구조/가구 각 행에는 선택 button과 별도의 `삭제` button을 둔다. 선택된 객체의 Inspector 끝에도 같은 action을 제공한다. Canvas의 작은 아이콘, swipe, long-press, `Delete` 키는 유일한 경로가 아니다.
- 포인터는 행 또는 Inspector의 `삭제`, 터치는 44×44 CSS px 이상의 같은 control, 키보드·낭독기는 `침대 삭제`, `위쪽 벽 문 삭제`처럼 대상이 포함된 button을 `Enter`/`Space`로 실행한다.

#### 확인·복구 정책

1. 실행하면 S-25 확인 dialog를 연다. 제목은 `<대상>을 삭제할까요?`, 본문은 `현재 Draft에서 제거됩니다. 삭제 뒤 잠시 실행 취소할 수 있으며, 저장하면 복구할 수 없습니다.`다.
2. 첫 초점은 `취소`, destructive action은 `삭제`다. 취소/Escape는 원래 delete trigger로 돌아가며 document를 바꾸지 않는다.
3. 확인하면 해당 ID를 메모리 `DraftDocument`의 `furniture` 또는 `structures` 배열에서 제거하고 dirty로 전환한다. 다음 PUT은 complete replacement이므로 배열에서 빠진 ID가 서버 삭제 의미다.
4. `삭제했습니다` polite status와 10초 동안 `실행 취소` action을 제공한다. Undo는 같은 ID·필드·좌표와 선택 전 상태를 복원하고 validation을 다시 계산한다. 새 객체 삭제, 저장 성공, route 이탈 중 먼저 일어난 사건이 이 1회 복구를 종료한다.
5. 저장 성공 뒤에는 P0 서버 복원이나 일반 undo/redo를 제공하지 않는다. 이는 단일 destructive 편집의 로컬 복구이며 P1 일반 undo/redo 또는 public 콘텐츠 `공개 중단`과 다르다.

#### 선택·초점·상태 동기화

- 삭제된 객체가 선택 상태였다면 selected ID와 Canvas highlight/Inspector 값을 같은 state update에서 비운다. 삭제된 행의 다음 행 → 이전 행 → `tabindex=-1`인 해당 `가구`/`구조` heading 순으로 초점을 옮긴다. 빈 목록 heading 다음의 `가구 추가` 또는 `문/창 추가`가 바로 이어지게 한다.
- 선택되지 않은 객체를 삭제하면 다른 selected ID와 그 Canvas/Inspector 상태는 유지하되, 제거된 delete trigger의 초점은 위 fallback 순서로 옮긴다. 삭제 dialog가 닫힌 뒤 제거된 trigger로 초점을 돌리지 않는다.
- 객체 목록, Canvas, Inspector, issue summary, `validation.publishable`, 저장 상태, 가구 수를 한 transaction처럼 갱신한다. 부분적으로 사라진 객체나 orphan issue를 한 frame이라도 표시하지 않는다.

#### 삭제 뒤 geometry 검증과 오류

- 클라이언트는 삭제 직후 전체 문서를 재검증한다: 방 치수, 구조 개수/폭(100 mm 이상)/wall range, 같은 벽 구조 keep-clear의 양의 면적 중첩, 가구 개수·필드·placement, room boundary, 가구↔가구 및 가구↔구조 keep-clear 충돌.
- 삭제된 객체 ID를 가리키는 issue/conflict는 제거하고 남은 두 구조가 관련된 오류는 두 행·관련 필드·Canvas·issue summary에 같은 code로 다시 연결한다. 가구가 0개가 되면 Draft 저장은 가능하지만 `가구를 1개 이상 추가하세요`와 함께 공개를 차단한다.
- 저장 실패는 삭제된 메모리 상태와 나머지 입력을 보존하고 `다시 저장`을 제공한다. 409도 로컬 document를 유지해 S-06으로 이동하며, 사용자가 손실 확인 뒤 `최신본으로 다시 열기`를 선택할 때만 로컬 삭제를 버린다.
- 저장 응답의 서버 `ValidationSummary`가 authoritative다. field/domain 오류는 남은 field/행/Canvas/issue summary에 연결하고, 삭제된 ID만 가리키는 불일치 응답은 일반 저장 오류로 처리해 로컬 입력과 request ID를 보존한다.

### 5.5 이동·회전·camera

| input | 선택 | 이동 | 회전 | camera |
|---|---|---|---|---|
| pointer | click/list | selected object drag, 10 mm snap | button | empty Canvas drag pan; buttons zoom/fit |
| touch | tap/list | selected object one-finger drag | 44 px button | empty Canvas one-finger pan; pinch optional + buttons 필수 |
| keyboard | list Enter/Space | Arrow 10 mm, Shift+Arrow 100 mm | `오른쪽으로 90° 회전` button | zoom/fit buttons |
| 속성 | list/canvas 선택 동기 | x/y 정수 1 mm | select/button 4값 | 해당 없음 |

- drag 시작 시 시작 좌표를 기억하고 Escape면 해당 조작만 취소한다.
- collision/out-of-bounds는 transient state로 허용한다. Draft 저장 가능, 공개 불가.
- 회전 결과는 축 정렬 점유 사각형의 좌상단 x/y를 유지하고 90/270에서 점유 폭/깊이를 교환한다.
- camera zoom/pan은 저장 payload에 포함하지 않는다. `화면에 맞춤`으로 fit-to-room 복구.

### 5.6 충돌·오류

- Canvas: 대상 outline + 겹친 영역 hatch.
- 목록: 해당 가구에 `문제 1` badge.
- 속성: `침대가 위쪽 문 보호영역과 겹칩니다.`와 관련 값.
- issue summary: conflict code별 문장과 대상 이동 link.
- 변 접촉은 허용하므로 error 표시하지 않는다.
- 구조 요소는 폭 100 mm 이상, `offsetMm >= 0`, `offsetMm + widthMm <= wallLengthMm`이어야 한다. 같은 벽의 두 구조 keep-clear가 양의 면적으로 겹치면 두 구조 행·관련 offset/폭 field·Canvas·issue summary에 같은 오류를 연결한다. 다른 벽 구조 keep-clear끼리의 중첩 자체는 공개 차단 오류가 아니다.

### 5.7 저장 상태

| state | label/control |
|---|---|
| clean | `저장됨` + 시각; 저장 button secondary/비활성 가능 |
| dirty | `저장되지 않은 변경` + 저장 enabled |
| saving | `저장 중…`; 저장/공개 중복 비활성 |
| saved | `오후 3:24에 저장됨`; 5초 뒤 clean 문구 유지 |
| invalid | `문제 n개 · Draft 저장 가능`; 공개 disabled |
| save failed | 입력 유지, inline banner, `다시 저장` |
| session expired | 입력 유지, 로그인 CTA |
| version conflict | 저장 중단, S-06 열기 |

#### revision conflict

- 제목 `다른 곳에서 이 배치가 변경되었습니다`.
- 현재 브라우저 값과 서버 최신본의 수정 시각/변경 요약을 읽기 전용으로 표시한다.
- P0 action: `편집 계속`(dialog 닫고 메모리 유지), `최신본으로 다시 열기`(현재 미저장 값 손실 재확인).
- 병합/별도 서버 저장을 암시하지 않는다.

### 5.8 공개

- 공개 button enable: 최신 revision + 방/구조/가구/배치 valid + 가구 ≥1 + 제목 valid.
- click → 제목(최대 120), 설명(최대 5,000) 확인 → S-05 공개 확인.
- 최종 submit 중 dialog 닫기/중복 제출을 막고 `공개 중…`.
- 성공: Post h1로 이동/초점. Draft는 PUBLISHED read-only가 된다.
- `ALREADY_PUBLISHED`: 새 성공을 과장하지 않고 기존 Post로 이동하며 `이미 게시된 배치입니다`.

### 5.9 미저장 이탈·세션

- dirty에서 app navigation/back/route change: `저장하지 않은 변경이 있습니다` dialog.
- `계속 편집` primary safe action, `변경 버리고 나가기` destructive.
- browser close는 플랫폼 기본 beforeunload를 보조 사용한다.
- 세션 만료 시 local in-memory state를 유지하고 로그인 뒤 같은 draftId로 복귀한다. 최신 revision 충돌이면 정상 409 흐름으로 이어진다.

## 6. F2 — Public Post와 Comment

### 6.1 Post 상세

- header: h1, 작성자 공개명, 시간, overflow menu(`신고`; 본인에게 `공개 중단`).
- 원본 Snapshot: 읽기 전용 Canvas + 가구 텍스트 목록 + camera controls.
- `배치안 제안`과 Proposal 목록, 비교 진입.
- Feedback summary: 확인 전/확인함/반영 예정/이번에는 미반영 count; filter는 목록 정렬을 바꾸지 않는다.
- Comment와 Proposal 하위 영역은 각각 독립 loading/error/retry.

### 6.2 Comment

- 오래된 순 `(createdAt ASC,id ASC)`, form은 목록 아래.
- 각 article: 작성자 공개명, time, body, Feedback badge/time, menu.
- Post 작성자에게만 상태 변경 control. Comment 작성자에게 자기 `공개 중단`; 모든 사람에게 `신고`.
- textarea: 1,000 code point counter, plain text, line break 허용.
- submit 전 공개 확인 S-05. 비로그인은 클릭 시 login 후 text/action 맥락 복귀.
- 성공: 목록 끝 추가, form을 빈 값으로 reset, 초점 유지, status announce.
- 429: 입력 유지, Retry-After 시각 표시.

## 7. F3 — Proposal

### 7.1 시작

- Post의 `배치안 제안` → 로그인 → 기준 Snapshot 복제 loading.
- 실패: `제안 편집기를 시작하지 못했습니다` + 재시도/게시물로.
- 구조/가구 정의는 read-only이며 lock icon/text `원본과 동일하게 유지됩니다`.

### 7.2 편집

- F1과 같은 Canvas, camera, 선택, 이동, 회전, 충돌, 접근성.
- 추가/삭제/이름/치수/구조 control은 제공하지 않는다.
- 속성: x/y/rotation만 editable; 이름/폭/깊이는 read-only.
- Proposal에는 별도 Draft 저장이 없다. 세션/실패 중에는 메모리 입력을 보존하되 route 이탈 시 S-07을 사용한다.
- 설명 2,000 code points 필수.

### 7.3 동일 배치

- 모든 placement unchanged면 최종 공개 전에 S-15.
- 문구: `가구 위치와 회전이 원본과 같습니다. 설명만으로 제안할까요?`
- actions: `계속 편집`, `설명만으로 제안`.
- cancel/continue는 입력을 보존하고 설명으로 초점을 돌린다.

### 7.4 성공·상세

- 공개 확인 뒤 성공하면 Proposal 상세 h1.
- 상세는 제안 배치/설명, Feedback badge, 비교 CTA, Post로 복귀, report/own withdraw.
- 정정은 `새 제안 만들기`로 안내하며 기존 Proposal 수정 UI를 제공하지 않는다.

## 8. F4 — 비교

### 8.1 공통

- 제목: `원본과 제안 비교`.
- 공통 camera toolbar: zoom out/in/fit. 한쪽 pan/zoom은 다른 쪽과 동기화.
- 변경 summary: `가구 3개 중 이동 1, 회전 1, 변경 없음 1`.
- table은 Canvas 뒤에 있고 상태 filter `전체/변경됨/변경 없음`을 선택적으로 제공할 수 있다.

### 8.2 wide

- 원본/제안 Canvas의 viewport 크기와 scale을 동일하게 유지.
- label은 Canvas 위에 항상 `원본`, `제안`으로 표시.
- 변경 table 행 선택 시 양쪽 같은 furniture를 outline/label로 강조하고 view 안으로 pan.

### 8.3 compact

- `원본`, `제안` tab; tab 전환 시 camera/선택 furniture 유지.
- 한 Canvas만 DOM/render tree에 활성화하되 inactive panel의 accessible state는 tab pattern으로 처리.
- table/list는 Canvas 다음 문서 흐름.

### 8.4 예외

- unchanged 전체: 정상 empty-like card가 아니라 `배치 변경 없음` success-neutral summary와 전체 table.
- loading: Canvas skeleton + table row skeleton.
- damage/integrity: `비교를 열 수 없습니다` + 재시도 + Post로. 내부 IDs 미노출.
- 404: 공통 접근 불가 S-22.

## 9. F5 — Feedback 결정 기록

### 9.1 표시

| value | label | 설명 |
|---|---|---|
| OPEN | 확인 전 | 작성자가 아직 상태를 기록하지 않음 |
| ACKNOWLEDGED | 확인함 | 읽었다는 기록 |
| PLANNED | 반영 예정 | 반영 의향; 자동 적용/완료 아님 |
| DECLINED | 이번에는 미반영 | 이번 상담에서 반영하지 않음 |

- badge + changed time + `Post 작성자`만 공개. actor ID/audit history는 UI 미노출.
- Post 상단 counts는 effective public Feedback만 센다.
- 상태 filter는 comments/proposals 각각에 적용할 수 있으나 생성 시각순을 유지한다.

### 9.2 변경 control

- Post 작성자만 각 Feedback card에서 `상태: <현재>` menu button을 본다.
- menu는 네 값과 설명. 현재 값에 check.
- 선택 즉시 desired final state PUT. submitting 동안 같은 control만 비활성.
- 성공: badge/time/count 동시 갱신, control focus 유지, live status.
- 같은 상태 no-op: `이미 <상태>으로 표시되어 있습니다` optional status; event 생성처럼 보이지 않음.
- 409: 최신 state/revision을 반영하고 `다른 화면에서 변경되었습니다` inline message. 사용자가 다시 선택.
- 403/404: control 제거, 공개 데이터 재조회. 콘텐츠 자체가 404면 공통 접근 불가.

### 9.3 재확인 경계

- Feedback 작성자는 공개 badge를 볼 수 있지만 P0 알림은 받지 않는다.
- UI copy는 `결과를 알렸습니다`를 쓰지 않고 `상태를 기록했습니다`를 쓴다.
- planned에서 새 Draft 생성/Proposal 적용 CTA를 제공하지 않는다.

## 10. 공개 안전

### 10.1 공개 확인 dialog

Post/Comment/Proposal별 대상명을 제목에 포함한다. checkboxes와 최종 action은 `SCREEN_INVENTORY.md` 6절을 따른다. 뒤로 가면 모든 입력을 유지한다.

### 10.2 공개 중단

| target | 성공 후 UX |
|---|---|
| Post | 자식도 공개에서 숨겨짐 설명 → `/layouts` → `게시물 공개를 중단했습니다` |
| Comment | Comment 제거 → Comment section heading focus → `댓글 공개를 중단했습니다` |
| Proposal | Proposal 제거 → Proposal section heading focus → `제안 공개를 중단했습니다` |

- reason codes는 Backend contract의 ACCIDENTAL_PUBLICATION/PRIVACY/NO_LONGER_WANTED/OTHER와 매핑.
- `OTHER`를 고르면 `기타 사유` textarea가 나타나며 trim 뒤 1~500 Unicode code points의 plain text가 필수다. `<현재>/500` counter를 연결하고 비어 있거나 초과하면 dialog의 오류 요약과 textarea를 연결한다.
- withdraw request는 `OTHER`일 때 `{ reasonCode: "OTHER", note: "<trimmed text>" }`를 보낸다. 다른 reason이면 `note`를 payload에서 생략하며, reason을 바꾸기 전 입력은 dialog가 열린 동안만 메모리에 보존한다.
- 400/422/429/503 또는 네트워크 오류에서 선택 reason과 note를 보존하고 첫 오류가 note이면 오류 요약을 거쳐 textarea로 이동할 수 있게 한다. note는 공개 화면·성공 응답·클라이언트 로그/analytics에 노출하지 않는다.
- 이미 회수된 own retry는 `이미 공개가 중단되었습니다` 성공으로 처리하고 404 상세를 재노출하지 않는다.

### 10.3 신고

- report reason은 PERSONAL_INFORMATION/HARASSMENT/SPAM/UNSAFE_CONTENT/COPYRIGHT/OTHER에 사용자 label을 매핑.
- 익명 challenge 실패는 다시 시도/로그인 신고 대안을 제공한다.
- 성공해도 콘텐츠를 즉시 숨기지 않는다.
- 429는 Retry-After, 503은 `비로그인 신고를 일시적으로 사용할 수 없습니다. 로그인 후 신고하거나 나중에 다시 시도해 주세요.`

## 11. 컴포넌트 상태 계약

| component | required states |
|---|---|
| Button | default, hover, active, focus-visible, disabled, loading; primary/secondary/destructive |
| Text field/textarea | default, hover, focus, filled, disabled, read-only, error; counter/helper |
| Object row | default, hover, focus, selected, error, read-only |
| Object delete | available(ACTIVE), confirm, deleted+undo, undo expired, unavailable(read-only/PUBLISHED/Proposal) |
| Feedback badge | open, acknowledged, planned, declined |
| Feedback menu | closed, open, selected option, submitting, 409, forbidden |
| Canvas object | default, hover(pointer only), selected, dragging, collision, keyboard focus proxy |
| Keep-clear | default, colliding; pattern+label |
| Status banner | info, success, warning, error; inline/page/section |
| Skeleton | page/section/row; aria-busy relationship |
| Bottom sheet | closed, half, full, modal-full; drag handle is not sole control |
| Tabs | default, selected, focus, disabled |
| Dialog | opening, ready, invalid, submitting, success/error, close return |
| Pagination | ready, loading more, error, end |
| Undo status | visible, action focused/idle, restored, expired/dismissed |

## 12. 콘텐츠 문구 기준

| 상황 | 권장 문구 |
|---|---|
| invalid Draft | `문제 2개가 있습니다. Draft는 저장할 수 있지만 공개할 수 없습니다.` |
| collision | `침대가 책상과 겹칩니다.` |
| structure collision | `침대가 위쪽 문 보호영역과 겹칩니다.` |
| delete confirm | `<대상>을 삭제할까요? 현재 Draft에서 제거됩니다.` |
| delete success | `<대상>을 삭제했습니다.` + `실행 취소` |
| save fail | `저장하지 못했습니다. 현재 입력은 유지되었습니다.` |
| 404 | `찾을 수 없거나 접근할 수 없습니다.` |
| unchanged Proposal | `가구 위치와 회전이 원본과 같습니다. 설명만으로 제안할까요?` |
| planned helper | `반영할 의향을 기록합니다. 배치가 자동으로 바뀌지는 않습니다.` |
| declined helper | `이번 상담에서는 반영하지 않겠다는 기록입니다.` |
| report success | `신고를 접수했습니다.` |
| withdraw success | `<콘텐츠> 공개를 중단했습니다.` |

## 13. 요구사항 추적

| UX 영역 | 요구사항 |
|---|---|
| 내 배치/Draft | FR-01/02/03/06/12/14 |
| 2D 편집/충돌/단위 | FR-04/05/13, NFR-01/03 |
| Post/Comment | FR-07/08/12/14/15/20 |
| Proposal | FR-09/10/12~15/20 |
| 비교 | FR-11/13/14 |
| Feedback | FR-20 |
| 공개 확인/withdraw/report | FR-15, NFR-02/06 |
| 오류/관측 UI | FR-12/14, NFR-04 |

## 14. Frontend 수용 기준

1. `SCREEN_INVENTORY.md` S-01~S-25가 route 또는 component state로 추적된다.
2. compact 320, medium 768, wide 1024/1440에서 정보 순서와 필수 action을 스크린샷/E2E로 검증한다.
3. invalid Draft 저장과 공개 차단, Proposal 변경 제한, F4 camera 동기화가 자동 테스트된다.
4. API 401/403/404/409/422/429/503이 본 명세의 입력 보존·문구·다음 action으로 매핑된다.
5. 포인터·터치·키보드/낭독기 수용 시나리오는 `ACCESSIBILITY_SPEC.md` A11Y-01~06을 통과한다.
6. 공개 확인, own withdraw, report, Feedback 4상태/409가 컴포넌트 및 통합 테스트에 포함된다.
7. ACTIVE Draft의 가구·문·창 삭제를 포인터·터치·키보드/낭독기로 완료하고, confirm/cancel/undo/초점 fallback·full geometry 재검증·save failure/409 입력 보존을 자동 및 수동 테스트한다.
8. `/drafts` 소비 테스트는 discriminated ACTIVE/PUBLISHED item, `(updatedAt DESC,id DESC)` snapshot cursor, 불완전 ACTIVE fallback, 단일 page 렌더를 검증한다. withdraw `OTHER`는 trimmed 1~500 code points의 `note` 전송·오류 입력 보존·public/log 미노출을 검증한다.
