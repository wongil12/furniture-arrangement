# MVP 화면 인벤토리

- Task: `TASK-20260807-002-design-ux`
- Status: Figma `00`~`11` 작성·검증 완료; `agent_review`
- Source of truth: `docs/product/USER_FLOWS.md`, `docs/product/REQUIREMENTS.md`, `workspace/shared/DECISIONS.md`
- Scope: Core MVP F1~F5. R3-A/R4-A는 화면 구현 범위가 아니라 확장 경계만 기록한다.

## 1. 라우트와 화면

| ID | 라우트/표면 | 사용자 | 핵심 목적 | 주요 상태 | 요구사항 |
|---|---|---|---|---|---|
| S-01 | `/layouts` 내 배치 | 인증 사용자 | ACTIVE Draft와 PUBLISHED 결과 재진입 | loading, empty, ready, partial error, pagination | FR-01/02/14 |
| S-02 | `/drafts/new` 생성 전이 | 인증 사용자 | 빈 Draft 생성 후 편집기로 이동 | submitting, 401, recoverable error | FR-01/02/12/14 |
| S-03 | `/drafts/:draftId` 원본 편집기 | Draft 소유자 | 방·문/창·가구·배치 작성·삭제, 저장, 공개 | clean, dirty, saving, saved, invalid, delete pending/undo, save failed, 409, session expired, 404 | FR-02~06/12~14 |
| S-04 | S-03 compact 편집기 | Draft 소유자 | 320~767 px에서 동일 편집 과업 | bottom sheet closed/half/full, selected, dragging, deleting/undo, pan, keyboard open | FR-04/13, NFR-03 |
| S-05 | 공개 확인 dialog | Draft/Comment/Proposal 작성자 | 개인정보 비포함·공개 노출 확인 | unchecked, checked, submitting, field error | FR-06/08/09/15 |
| S-06 | revision conflict dialog | Draft 소유자 | 현재 메모리 입력과 최신 저장본 충돌 복구 | loading latest, compare ready, reload confirm, error | FR-12/14 |
| S-07 | 미저장 이탈 dialog | Draft/Proposal 편집자 | dirty 입력 손실 방지 | stay, leave | FR-12/14 |
| S-08 | session expired dialog/banner | 보호 쓰기 사용자 | 입력을 유지한 채 로그인 후 복귀 | 401, login pending, return failed | FR-01/12/14 |
| S-09 | `/posts/:postId` Post 상세 | 모든 방문자 | 원본 Snapshot·설명·Feedback 읽기 | page loading, ready, child partial loading/error, 404 | FR-01/07/11/14/20 |
| S-10 | S-09 Post 작성자 보기 | Post 작성자 | Feedback 요약/필터/상태 변경, Post 공개 중단 | status menu, updating, 409, withdraw | FR-07/15/20 |
| S-11 | Comment 목록·작성 영역 | 모든 방문자/인증 작성자 | 시간순 조언 읽기·작성 | loading, empty, ready, next-page, compose, 401, 422, 429, submit error | FR-08/12~15/20 |
| S-12 | Proposal 목록 영역 | 모든 방문자 | 배치 제안 탐색·비교 진입 | loading, empty, ready, next-page, filter, partial error | FR-07/09~11/14/20 |
| S-13 | `/posts/:postId/proposals/new` Proposal 편집기 | 인증 사용자 | 원본 구조·가구를 보존한 위치/회전 제안 | loading clone, ready, invalid, unchanged confirm, session expired, submit error | FR-09/10/12~15 |
| S-14 | S-13 compact 편집기 | 인증 사용자 | 작은 화면에서 위치·회전·설명 작성 | sheet states, selected, pan, public action | FR-09/13, NFR-03 |
| S-15 | 동일 배치 확인 dialog | Proposal 작성자 | 배치 변경 없이 설명만 공개할지 확인 | confirm, cancel | FR-09 |
| S-16 | `/posts/:postId/proposals/:proposalId` Proposal 상세 | 모든 방문자 | 제안 설명·배치·Feedback 상태·비교 진입 | loading, ready, 404, child action error | FR-09~11/14/15/20 |
| S-17 | `/posts/:postId/proposals/:proposalId/comparison` 비교 | 모든 방문자 | 원본과 제안을 동일 camera로 비교 | loading, ready, unchanged, damaged/error, 404 | FR-11/13/14 |
| S-18 | S-17 compact 비교 | 모든 방문자 | 원본/제안 단일 탭과 변경 목록 비교 | original tab, proposal tab, selected row, 320 reflow | FR-11/13, NFR-03 |
| S-19 | Feedback 상태 menu/popover | Post 작성자 | open/acknowledged/planned/declined 기록 | closed, open, submitting, success, 409, 403/404 | FR-20 |
| S-20 | 작성자 공개 중단 dialog | 해당 콘텐츠 작성자 | Post/Comment/Proposal 공개 회수 | reason, OTHER note, confirm, submitting, already withdrawn, error | FR-07/10/15 |
| S-21 | 신고 dialog | 모든 방문자 | 공개 콘텐츠 신고 | reason, details, anonymous challenge, submitting, success, 404, 429, 503 | FR-15, NFR-06 |
| S-22 | 공통 접근 불가 화면 | 모든 사용자 | 존재 은닉 404 처리 | not found/access denied merged | FR-01/07/10/14 |
| S-23 | 공통 장애/재시도 panel | 모든 사용자 | 부분 실패를 본문과 분리해 복구 | retrying, failed, recovered | FR-12/14, NFR-04 |
| S-24 | 키보드 도움말 dialog | 편집기 사용자 | 이동·회전·camera 조작 발견 | open, close, return focus | FR-04/13 |
| S-25 | ACTIVE Draft 객체 삭제 dialog/status | Draft 소유자 | 가구·문·창 제거 영향 확인과 저장 전 1회 복구 | confirm, cancel, deleted+undo, undo, expired, geometry revalidated, save error/409 | FR-02~05/12~14 |

## 2. 핵심 Figma 프레임

Figma는 모든 API 오류 조합을 별도 화면으로 복제하지 않는다. 아래 핵심 프레임과 상태 보드가 저장소 명세의 대표 시각 기준이다.

| Figma frame name | 기준 크기 | 포함 화면/상태 | 목적 |
|---|---:|---|---|
| `00 / UX Overview` | 1440 × 가변 | IA, F1~F5 연결, breakpoint | 검토자 진입점 |
| `01 / My layouts / Wide` | 1440 × 1024 | S-01 ready + empty inset | Draft/Post 재진입 |
| `02 / Draft editor / Wide` | 1440 × 1024 | S-03 dirty+invalid, selected furniture + delete action | 3열 편집기 기준 |
| `03 / Draft editor / Compact` | 390 × 844 | S-04 selected + half sheet + 44 px delete | 터치/작은 화면 기준 |
| `04 / Post detail / Owner / Wide` | 1440 × 1200 | S-09/10/11/12/19 | Feedback 결정 기록·안전 액션 |
| `05 / Post detail / Visitor / Compact` | 390 × 1000 | S-09/11/12 | 읽기·댓글·제안 진입 |
| `06 / Proposal editor / Wide` | 1440 × 1024 | S-13 invalid/description | 제한 편집 기준 |
| `07 / Comparison / Wide` | 1440 × 1024 | S-17 moved/rotated/unchanged | 동기 camera + 변경 표 |
| `08 / Comparison / Compact` | 390 × 1000 | S-18 proposal tab | 단일 탭 + 접근 가능한 목록 |
| `09 / Safety & publish dialogs` | 1440 × 가변 | S-05/15/20/21 | 공개 확인·withdraw·report |
| `10 / State matrix` | 1440 × 가변 | loading/empty/error/409/401/404/429 + S-25 confirm/undo | 구현 상태 기준 |
| `11 / Accessibility annotations` | 1440 × 가변 | focus order, delete fallback, keyboard/touch, live region | 개발·검증 주석 |

## 3. breakpoint별 화면 구조

| 표면 | compact 320~767 | medium 768~1023 | wide 1024+ |
|---|---|---|---|
| 내 배치 | 1열 카드, primary CTA 상단 | 2열 카드 | 목록/필터 + 3열 카드 가능 |
| 편집기 | header → 상태 → Canvas → toolbar → bottom sheet; 저장/공개 sticky action | Canvas 최소 424 px + 300 px inspector 2열 | 240 px 객체 목록 + 유동 Canvas + 280 px 속성/오류 |
| Post 상세 | 제목/메타 → 원본 Canvas → 가구 → Feedback 요약 → Proposal → Comment | 본문 + 보조 rail 또는 세로 분할 | 원본/본문 2/3 + Feedback rail 1/3 |
| Proposal 편집 | Draft compact와 같되 구조/가구 정의 탭 read-only | Canvas + read-only 목록/속성 | 목록 240 + Canvas + 속성/설명 320 |
| 비교 | 원본/제안 tablist → 단일 Canvas → 변경 목록 | 가용 폭이 900 px 미만이면 compact 규칙, 이상이면 2열 | 같은 크기 Canvas 2개 + 동기 camera → 변경 표 |
| dialog | viewport margin 16, width `min(100%-32, 560)` | 최대 560 | 최대 560 |

## 4. 편집기 정보 구조

| 영역 | 내용 | 상호작용/상태 |
|---|---|---|
| App header | 내 배치로, Draft 이름, 저장 상태 | h1은 화면 이름; dirty/saving/saved/invalid text |
| Object list | 구조, 가구, 이슈 수 | 각 행의 선택 button + ACTIVE 전용 대상명 `삭제` button; Tab 접근, Proposal/PUBLISHED는 read-only |
| Canvas | 방, 문/창, 800 mm keep-clear, 가구, 선택/충돌 | drag/pan/zoom/fit; Canvas는 유일 조작면이 아님 |
| Canvas toolbar | zoom out/in, 화면에 맞춤, 키보드 도움말 | 항상 보이는 버튼; 44×44 이상 |
| Inspector | 이름, 폭/깊이, x/y, 회전, 벽/offset/폭, ACTIVE 전용 삭제 | editable/read-only를 명시; mm 입력과 파생 m helper; destructive action은 끝에 분리 |
| Issue summary | 오류 수, 가구/필드로 이동 | 오류 요약에 제출 후 초점; 색 외 icon/text |
| Action bar | 저장, 공개/Proposal 공개, 나가기 | invalid는 저장 허용·공개 비활성; submitting 중 중복 차단 |

## 5. 상태 매트릭스

### 5.1 공통 비동기 상태

| 상태 | 화면 표현 | 행동 |
|---|---|---|
| initial loading | h1은 유지하고 콘텐츠 골격, `aria-busy=true` | 실행 제어 비활성; 10초 이상이면 진행 문구 |
| partial loading | 해당 Comment/Proposal 영역만 골격 | Post 본문과 다른 영역 사용 가능 |
| empty | 설명 + 다음 primary action | 빈 것을 오류로 표현하지 않음 |
| submitting | 버튼 label을 동작형으로 변경, spinner + text | 동일 제출 비활성; 취소 가능 여부 명시 |
| recoverable error | 원인 범주 + 재시도 + 안전한 request ID 복사 | 입력 유지; 영역 단위 재시도 |
| 401/session expired | 로그인 필요 + 입력 보존 안내 | 로그인 후 원래 route/action으로 복귀 |
| 403 | 정책상 허용되지 않음 | 대상 존재를 이미 아는 경우만 표시 |
| 404 | `찾을 수 없거나 접근할 수 없습니다` | 존재/작성자/숨김 이유 미노출 |
| 409 revision | 현재 입력 유지 + 최신 revision 확인 | 최신본 미리보기, 다시 열기 확인 |
| 422 field/domain | fieldErrors/conflicts를 field/list/Canvas/summary 연결 | 첫 오류가 아닌 요약에 초점 |
| 429 | 제한 이유의 일반 문구 + 재시도 가능 시각 | `Retry-After` 기반 countdown은 보조, 자동 제출 금지 |
| 503 anonymous report | 신고 기능 일시 중단, 로그인 신고 대안 | raw 네트워크 정보 미표시 |

### 5.2 ACTIVE Draft 삭제 상태

| 상태 | 화면·초점 | 동기화/복구 |
|---|---|---|
| available | 구조/가구 행과 선택 Inspector에 `삭제`; compact 44×44 이상 | swipe/long-press/Canvas icon은 보조만 허용 |
| confirm | `<대상>을 삭제할까요?`; 첫 초점 `취소`, 다음 `삭제` | 취소/Escape는 trigger 복귀, document 불변 |
| deleted | 대상 행·Canvas·Inspector·관련 issue 제거; dirty | 초점: 다음 행 → 이전 행 → focusable 목록 heading; `삭제했습니다` polite status |
| undo available | 10초 `실행 취소` action | 같은 ID·필드·좌표 복원 후 full geometry 재검증 |
| undo ended | 새 삭제, 저장 성공, route 이탈 중 먼저 발생 | P0 일반 undo/redo나 저장 후 서버 복원 없음 |
| last furniture removed | 빈 목록 + `가구 추가`; `가구 1개 이상` issue | Draft 저장 가능, 공개 disabled |
| save failed | 삭제된 로컬 document와 입력 유지 | 다시 저장; 삭제된 ID로 초점/issue를 만들지 않음 |
| 409 | 삭제된 로컬 document 유지, S-06 | 손실 재확인 뒤 최신본 reload 시에만 로컬 삭제 폐기 |

삭제 직후 room/structure/furniture 전체 geometry를 재검증한다. 구조 폭 100 mm, wall range, 같은 벽 keep-clear 양의 면적 중첩, room boundary, 가구↔가구/keep-clear 충돌을 다시 계산하고 목록·Canvas·Inspector·issue summary·`publishable`을 한 state update로 맞춘다.

### 5.3 내 배치 list item 상태

- 내 Draft 정렬/cursor: `(updatedAt DESC,id DESC)`. cursor는 owner/filter에 묶인 서버 불투명 list snapshot이며, 같은 cursor chain은 중간 저장에도 최초 membership의 중복·누락 없이 유지한다. 새로고침은 최근 수정 Draft를 반영한 새 snapshot이다.
- `ACTIVE_DRAFT`: 방 치수 또는 `방 크기 미입력`, 가구 수(0 포함), 마지막 저장 시각, 계속 편집 링크를 한 item DTO로 렌더한다.
- `PUBLISHED_DRAFT`: Post 제목, 게시 시각, Post 링크를 한 item DTO로 렌더하며 편집 action은 없다.
- `kind/state` 불일치나 PUBLISHED Post 요약 누락은 해당 카드만 오류 fallback으로 표시한다. 카드별 Draft/Post 추가 조회에 의존하지 않는다.

### 5.4 Feedback 상태

| API value | UI label | 의미 | 색 외 표현 |
|---|---|---|---|
| `OPEN` | 확인 전 | Post 작성자가 아직 결정 상태를 기록하지 않음 | 빈 원 아이콘 + text |
| `ACKNOWLEDGED` | 확인함 | 읽었다는 수신 기록 | check 아이콘 + text |
| `PLANNED` | 반영 예정 | 반영 의향; 자동 적용/실제 완료 아님 | flag 아이콘 + text |
| `DECLINED` | 이번에는 미반영 | 이번 상담에서 반영하지 않음 | minus-circle 아이콘 + text |

상태 변경으로 목록 순서를 바꾸지 않는다. Post 상단 count/filter와 각 Feedback badge가 같은 값을 사용한다. 비작성자에게는 badge만 보이고 상태 변경 control은 없다.

## 6. 안전 흐름

### 공개 확인

- 적용: Post, Comment, Proposal 각각의 최종 공개 직전.
- checkbox 1: `정확한 주소, 연락처 등 개인을 식별할 정보를 입력하지 않았습니다.`
- checkbox 2: `이 내용이 누구나 볼 수 있게 공개되고 P0에서는 내용을 수정할 수 없음을 이해했습니다.`
- 두 항목 모두 체크해야 최종 제출 가능하다. 오류 시 dialog 제목 다음의 오류 요약에 초점을 둔다.

### 작성자 공개 중단

- 제목: `<콘텐츠> 공개를 중단할까요?`
- 본문: 즉시 공개에서 사라지며 P0에서 복원되지 않음을 설명한다. Post는 자식 Comment/Proposal도 함께 숨겨짐을 별도 경고한다.
- 사유: `실수로 공개`, `개인정보 포함`, `더 이상 공개하지 않음`, `기타`.
- `기타`는 500 code point 이하 note 필수.
- UI field label은 `기타 사유`, 값은 trim 뒤 1~500 Unicode code points의 plain text다. `<현재>/500` counter를 textarea와 연결한다.
- `OTHER` request에만 `note`로 전송하고 다른 사유에서는 생략한다. 제출 실패 시 reason/note를 보존하고, note는 public UI·성공 응답·클라이언트 로그/analytics에 표시하지 않는다.
- destructive 버튼: `공개 중단`; 취소가 먼저 초점. 성공 후 대상이 Post면 `/layouts`, Comment/Proposal이면 Post 상세의 인접 heading으로 이동하고 제거를 알린다.

### 신고

- 사유: `개인정보`, `괴롭힘`, `스팸`, `위험한 내용`, `저작권`, `기타`.
- details 500 code point 이하 선택; `기타`는 details 필수.
- 비로그인은 challenge를 완료한 뒤 제출한다. 성공은 콘텐츠가 즉시 사라진다는 표현 없이 `신고를 접수했습니다`로 알린다.

## 7. Figma와 저장소 동기화 규칙

- Figma 프레임 이름의 ID와 본 문서 S-ID를 frame description에 기록한다.
- Figma는 대표 화면/상태의 시각 기준이며, 모든 오류 코드·키보드·낭독기 수용 기준은 `UX_SPEC.md`와 `ACCESSIBILITY_SPEC.md`가 최종 텍스트 기준이다.
- R3-A 벽 순차 작성기와 R4-A 입체 배치 미리보기는 Core MVP Figma 화면에 숨겨진 CTA로 넣지 않는다.
