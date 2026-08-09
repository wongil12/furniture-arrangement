# MVP 사용자 흐름

용어와 P0 수명주기는 [PRODUCT_BRIEF.md](PRODUCT_BRIEF.md)를 따른다. 각 흐름의 상태는 화면 전체와 독립 하위 영역(댓글·제안 목록)에 각각 적용된다.

## 공통 진입·응답 정책

| 대상/행동 | 비로그인 | 인증 사용자 | 직접 URL/오류 처리 |
|---|---|---|---|
| Public Post, Proposal, Comparison 읽기 | 허용 | 허용 | 없거나 숨겨진 대상은 `404 RESOURCE_NOT_FOUND` 접근 불가 화면 |
| Draft 직접 URL 읽기 (GET) | 404 접근 불가 화면 | 소유자만 허용 | ACTIVE는 편집, PUBLISHED는 읽기 전용 Post 링크; 타인/없는 Draft는 404 |
| Draft 생성/수정/공개 (쓰기) | 401 로그인 후 원래 쓰기 맥락 복귀 | ACTIVE Draft 소유자만 허용 | 타인/없는/PUBLISHED Draft 수정은 404 |
| 댓글/Proposal 생성 | `401` 로그인으로 이동, 성공 후 작성 맥락 복귀 | 부모 Post가 public일 때만 허용 | 공개 대상이 아니면 404 |
| 공개 객체에 정책상 금지된 행동 | 해당 없음 | 403 | 안전한 정책 메시지; 다른 사용자 식별자 미노출 |

처음 화면을 열 때는 콘텐츠 골격/로딩 상태를 보인다. Post 본문은 댓글·제안 목록 실패와 독립적으로 읽을 수 있고, 하위 목록은 각자 재시도한다. 접근 불가 화면은 원본 존재 여부를 드러내지 않는다.

## F1. Draft 작성, 보존, 공개

```text
내 배치 목록(빈 상태) → 새 Draft → 구조/가구/배치 편집
                             ├─ 조건부 저장 → 같은 편집기에서 saved 상태
                             ├─ 나가기 → 내 배치 목록 → Draft 재진입
                             └─ 유효 + 제목 + 공개 고지 확인 → 공개 → PUBLISHED terminal + 불변 Snapshot/Post 상세
```

### Draft 상태와 정상 흐름

1. 로그인 사용자가 `새 배치`를 선택하면 빈 Draft가 생성된다. 빈 Draft도 저장·목록 재진입 가능하지만 공개는 불가하다.
2. 사용자는 방 치수, 문/창, 가구, 위치·회전을 입력한다. Draft 저장 최소 조건은 생성된 Draft ID이며, 방/가구/배치가 불완전하거나 충돌 중이어도 소유자 전용으로 저장된다.
3. 편집기는 `clean`, `dirty`, `saving`, `saved`, `invalid`, `save failed`, `version conflict`, `session expired`를 표시한다. `invalid`는 저장을 막지 않지만 공개를 막는다.
4. 조건부 저장 성공 뒤 화면에 남아 저장 시각을 알린다. `나가기`를 선택하면 내 배치 목록으로 이동한다. 목록은 Draft와 공개 Post를 구분하고 해당 Draft 편집기로 재진입한다.
5. 공개는 가구 1개 이상, 방·구조·가구·배치 유효, 제목 유효, 최신 `revision`일 때만 가능하다. 제출 전 사용자는 정확한 주소·개인 식별 정보가 없고 공개됨을 확인한다.
6. 서버는 한 트랜잭션에서 Draft를 검사하고 불변 Snapshot/Post를 만든 뒤 Draft를 `PUBLISHED` terminal과 `publishedPostId`로 전환한다. Draft 하나는 Post 하나만 만들며, 같은 Draft의 후속 공개 요청(다른 멱등 키 포함)은 새 결과를 만들지 않고 기존 Post의 `ALREADY_PUBLISHED` 성공 결과를 반환한다.
7. 공개 성공 시 Post 상세의 `h1`에 초점을 두고 성공을 알린다. PUBLISHED Draft는 소유자에게 읽기 전용 Post 링크로 보이고 수정/재공개 제어가 없다. 수정이 필요하면 새 Draft를 만든다.
8. Core MVP의 구조 입력은 직사각형 방이다. 비직사각형 직접 그리기는 이 흐름에 숨겨진 미완성 제어로 넣지 않으며, R3-A에서 별도 `벽 그리기` 흐름으로 제공한다.

### 구조·가구·배치 조작

| 입력면 | 완료 행동 | 정확도·피드백 |
|---|---|---|
| 포인터 | 가구 선택, 선택 가구 드래그, 명시적 회전 버튼 | 드래그 결과는 10 mm 스냅. 충돌/경계 이탈을 즉시 텍스트와 시각으로 표시 |
| 터치 | 탭 선택, 선택 가구 드래그, 44×44 CSS px 이상 회전/zoom 버튼 | 선택 가구 드래그는 이동, 빈 Canvas 드래그는 pan; pinch가 아니라 항상 보이는 zoom 버튼도 제공 |
| 키보드/낭독기 | 가구 목록에서 Tab, Enter/Space 선택; 방향키 이동; 명시적 회전 버튼 | 방향키 10 mm, Shift+방향키 100 mm, Escape는 현재 드래그/조작 취소. 조작 뒤 선택·초점 유지 |
| 속성 패널 | 선택 가구의 이름, x, y, 회전 직접 입력 | x/y는 1 mm 정수까지 허용. 목록과 Canvas에 동일한 선택·충돌 상태 반영 |

구조 요소는 `wall`, `offsetMm`, `widthMm`, `kind`를 입력한다. 화면은 요소 선분과 실내 800 mm keep-clear 영역을 구분해 보이며, 보조기술에는 종류·벽·offset·폭·충돌 대상을 제공한다. 충돌 표시는 색만 사용하지 않고 Canvas, 가구 목록 오류 배지, 오류 요약을 같은 ID로 연결한다.

### F1 예외·복구·이탈

| 상태 | 표시와 다음 행동 | 입력 보존 |
|---|---|---|
| 초기 로딩/목록 로딩 | 골격 표시. 목록 실패는 재시도 및 새 Draft CTA | 해당 없음 |
| 목록 빈 상태 | “아직 저장한 배치가 없습니다”와 새 배치 CTA | 해당 없음 |
| 불완전/충돌 Draft | 충돌 대상과 해결 문장. 저장 가능, 공개 비활성 | 보존 |
| 필드 오류 | 오류 요약에 초점, 항목은 각 필드로 이동. DOM/시각 순서 일치 | 보존 |
| 저장 실패 | `save failed`, 실패 이유·재시도 표시 | 현재 편집 상태 보존 |
| `409 REVISION_CONFLICT` | 저장을 중단하고 현재 변경을 메모리에 유지. 최신 저장본 미리보기 후 `최신본으로 다시 열기` 확인 | 현재 편집 상태 보존; 서버 병합/별도 저장은 P1 |
| 세션 만료 | `session expired`와 로그인 CTA. 로그인 후 같은 Draft/작성 상태로 복귀 | 메모리 내 편집 상태 보존 |
| 미저장 이탈 | dirty 상태에서 이탈 확인. 남기면 Draft 상태 유지, 나가면 마지막 저장본으로 복귀 | 마지막 저장본만 보장 |
| 중복/재시도 | 진행 중 제어 비활성. 생성/공개 요청에는 멱등 키 사용 | 같은 키·같은 요청은 같은 결과 |
| 이미 PUBLISHED Draft 공개 | 새 Snapshot/Post를 만들지 않고 기존 Post 상세로 이동, `이미 게시된 배치입니다` 상태 알림 | 해당 없음 |

## F2. Public Post 읽기 및 가이드 댓글

```text
Public Post 상세 → 원본 Snapshot 읽기 + 댓글/제안 하위 목록 읽기
                    └→ 댓글 입력 → 멱등 제출 → 시간순 목록 끝에 새 댓글
```

1. 공개 상세는 제목, 설명, 읽기 전용 원본, 가구 목록, 댓글, 제안 목록을 표시한다. 댓글은 `(createdAt ASC, id ASC)`로 고정해 오래된 순으로 보인다.
2. 댓글 폼은 댓글 목록 아래에 둔다. 성공한 새 댓글도 목록 끝에 추가하며 포커스를 강제로 옮기지 않고 `status`로 추가 사실을 알린다. 시각은 지역화된 텍스트와 기계 판독 가능한 `datetime`을 함께 제공한다.
3. 로그인 사용자는 댓글 공개 전 개인정보·정확한 주소/식별 정보 비포함과 공개 노출을 확인한 뒤 plain-text 댓글을 멱등 키와 함께 제출한다. 세션이 제출 중 만료되면 입력을 메모리에 유지하고 로그인 뒤 같은 Post·본문으로 복귀한다.
4. Post/댓글 내용 수정은 P0에 없다. 작성자는 자신의 Post/댓글에서 `공개 중단`을 요청할 수 있고, 모든 공개 객체에는 신고/공개중단 요청이 있다. Post가 withdraw/takedown되면 Post와 자식 댓글/Proposal은 public API에서 404다.

| 상태 | 시스템 반응 |
|---|---|
| 댓글 로딩/부분 실패 | Post 본문은 유지하고 댓글 영역만 로딩/재시도 표시 |
| 댓글 없음 | “첫 가이드를 남겨 보세요”와 로그인/댓글 CTA |
| 공백·길이 초과 | 입력 근처 글자 수·제약·오류 표시, 제출 불가 |
| 공개 확인 미체크 | 댓글 공개 불가. 개인정보·공개 노출 고지를 다시 표시 |
| 제출 실패/세션 만료 | 본문을 유지하고 재시도 또는 로그인 뒤 복귀 |
| 공개 Post를 찾지 못함 | 접근 불가 화면; 내용·작성자 노출 없음 |
| 작성자 공개 중단 | 대상 Comment는 즉시 withdrawn으로 숨기고 Post 상세에서 제거한다. Post 자체 withdrawal은 Post/자식 전체를 숨긴 뒤 내 배치 목록으로 이동한다. |
| 제3자 신고 | 대상·사유를 확인하고 접수 결과를 알린다. 운영자 takedown 전에는 공개 상태가 즉시 바뀌지 않는다. rate limit/봇 방어 초과 시 429과 재시도 시점을 안내한다. |

## F3. 불변 파생 Proposal 만들기

```text
Public Post 상세 → 배치안 제안 → 기준 Snapshot 완전 복제 → Proposal 편집
→ 설명 유효 + 배치 유효 → (동일 배치면 의도 확인) → 멱등 공개 → Proposal 상세
```

1. 로그인 사용자가 공개 Post에서 시작하면 시스템은 그 Post의 고정 `baseLayoutSnapshotId`와 모든 `snapshotFurnitureId`를 제안 상태로 복제한다.
2. 제안 편집기에는 F1과 같은 입력면·10 mm 스냅·1 mm 속성 입력·충돌·세션/실패 보존을 적용한다. 구조와 스냅샷 가구 정의의 추가·삭제·변경은 UI와 서버 모두에서 거절된다.
3. Proposal은 모든 원본 `snapshotFurnitureId`에 대해 정확히 하나의 x/y/rotation을 가져야 한다. 누락·중복·추가 ID 및 유효하지 않은 배치는 공개할 수 없다.
4. 설명이 유효하고 배치가 유효하며 공개 고지를 확인했을 때 공개한다. 전 항목이 원본과 동일하면 `위치 또는 회전 변경이 없습니다. 설명만으로 제안할까요?`를 확인하며, 취소해도 입력을 유지한다.
5. 성공 시 불변 Proposal과 기준 Snapshot 연결을 저장하고 Proposal 상세의 `h1`로 이동한다. 잘못된 제안의 정정은 새 Proposal 공개로 한다. 작성자는 자신의 Proposal 공개 중단을 요청할 수 있고, 운영자 takedown 또는 부모 Post 회수 뒤에는 공개 조회되지 않는다.

| 상태 | 시스템 반응 |
|---|---|
| 제안/기준 Snapshot 로딩 실패 | 시작 불가 안내와 Post 상세 복귀·재시도. 내부 ID 노출 없음 |
| 비로그인/세션 만료 | 로그인 후 같은 Post의 제안 작성 맥락으로 복귀, 입력 보존 |
| 구조/가구 변경 시도 | 해당 UI 없음; API는 422 도메인 검증 오류 |
| 충돌·설명 오류 | 구체적 대상/필드 오류, 공개 불가; 편집 상태 보존 |
| 공개 확인 미체크 | Proposal 공개 불가. 개인정보·공개 노출 고지를 다시 표시 |
| 공개 재시도 | 동일 멱등 키·동일 요청은 같은 Proposal 결과를 반환 |
| 작성자 공개 중단 | Proposal은 즉시 withdrawn으로 숨기고 Post의 제안 목록에서 제거한다. |

## F4. 원안과 Proposal 비교

```text
Public Post 상세 → Proposal 선택 → 비교 열기 → wide: 나란히 / compact: 원본·제안 탭
                                                  └→ 변경 목록 → Proposal 또는 Post 상세 복귀
```

1. 비교는 Proposal의 고정 `baseLayoutSnapshotId`와 Proposal 배치를 `snapshotFurnitureId`로 조인한다. 서버가 `moved`, `rotated`, `unchanged`를 계산해 제공한다.
2. wide(1024 px 이상)는 원본·제안을 나란히 보이며 같은 카메라 상태를 동기화한다. medium(768~1023 px)은 같은 패턴을 우선하되 공간이 부족하면 compact 규칙을 사용한다.
3. compact(320~767 px)는 `원본`/`제안` 단일 선택 탭을 사용한다. 선택 상태는 프로그램적으로 노출하고 탭 전환 뒤에도 같은 camera(zoom/pan) 상태를 유지한다. 변경 목록은 Canvas 다음 문서 흐름에 둔다.
4. 변경 목록은 시각 Canvas의 보조 수단이며, 접근 가능한 표/목록으로도 제공한다. 각 행은 가구 이름, `이동됨`/`회전됨`/`변경 없음`, 원본 `x/y/rotation`, 제안 `x/y/rotation`을 텍스트로 읽는다. 행 선택은 양쪽/현재 Canvas에서 해당 가구를 강조하고 화면 안으로 이동시키지만, 값 판독에는 Canvas가 필요 없다.
5. 전체 비교에서 변경이 없으면 정상 상태로 `배치 변경 없음`과 모든 가구가 기준 원본과 동일하다는 텍스트 요약을 표시한다.

| 상태 | 시스템 반응 |
|---|---|
| 제안 없음 | 비교 제어를 숨기고 Proposal CTA를 표시 |
| 비교 로딩/실패 | 로딩 상태 또는 `비교를 열 수 없습니다`와 재시도·원본 Post 복귀 제공 |
| Snapshot 불일치/손상 | 사용자에게 내부 식별자 없는 비교 불가 상태를 보이고, 서버는 정합성 오류를 기록 |
| compact 접근성 | 탭, 변경 목록, 복귀 제어가 320 px에서 가로 스크롤 없이 보이며 확대 텍스트에서도 재배치 |
| 화면 낭독기 비교 | 키보드로 변경 표에 진입해 한 행씩 원본·제안 x/y/회전과 변경 상태를 판독하고 Post/Proposal 상세로 복귀 가능 |

## F5. 상담 피드백 루프

```text
Post 상세 → Comment 또는 Proposal 확인 → Post 작성자가 Feedback 결정 상태 선택
                                                ├─ acknowledged: 확인함
                                                ├─ planned: 반영 예정
                                                └─ declined: 이번에는 미반영
```

1. Comment와 Proposal은 모두 1:1 `Feedback`으로 표시되며 최초 상태는 `open`이다.
2. Post 작성자만 effective public Feedback에서 `open`, `acknowledged`, `planned`, `declined` 중 어느 값으로든 바꿀 수 있다. 상태는 가구 위치, Proposal 내용, 원본 Snapshot을 바꾸지 않는다. 같은 상태 요청은 성공 no-op이고, 다른 탭의 stale revision은 409으로 현재 상태를 다시 표시한다.
3. `planned`는 “작성자가 반영할 의향을 기록함”, `declined`는 “이번에는 반영하지 않음”을 뜻한다. 어느 쪽도 자동 병합·새 Draft 생성·구매/실행·실제 반영 완료를 뜻하지 않는다. 한 Post의 planned 수에는 제한이 없다.
4. 상태 badge와 변경 시각은 Comment/Proposal 및 Post 상단 상태별 수 요약에서 텍스트로 공개하며, 목록은 생성 시각순을 유지하고 상태 필터만 제공한다. 공개 UI에는 변경자 ID 대신 `Post 작성자`만 표시하고 전체 이력은 audit으로 보존한다.
5. P0은 별도 알림을 보내지 않는다. Feedback 작성자는 안정적인 Post/Proposal URL을 다시 열어 상태를 **재확인**할 수 있다. 따라서 P0은 결과를 기록·재확인하게 할 뿐 전달 완료를 보장하지 않는다. 답글·멘션·알림은 P1이다.

| 상태 | 시스템 반응 |
|---|---|
| 비작성자가 상태 변경 시도 | 상태 제어를 보이지 않고 API는 403 |
| 상태 변경 실패/409 | 기존 상태를 유지하고 실패·재시도 또는 최신 상태 확인 제공 |
| 같은 상태 재요청 | 상태/이력 추가 없이 현재 상태 성공 결과를 표시 |
| Feedback/부모 Post가 withdraw/takedown | 상태 제어·공개 콘텐츠를 404로 숨김 |
| 상태 변경 성공 | “이 피드백을 반영 예정으로 표시했습니다” 등 현재 상태를 live region으로 알림 |

## R3-A 후속 흐름: 벽 순차 작성기

```text
not started → 시작점 설정 → drawing open chain → closable → [명시적 방 닫기]
  → closed valid → 구조 배치 → 가구 배치
  → closed invalid → 벽/종속 항목 수정 → closed valid
  구조 배치/가구 배치/closed valid·invalid → 방 다시 열기 → drawing open chain
```

벽 목록이 기준 데이터다. Canvas 클릭/터치는 다음 N/E/S/W 벽의 방향·길이를 제안할 뿐, 동일한 순서형 목록과 함께 즉시 확인·수정된다. 방향은 실제 방위가 아닌 Canvas 기준 `위/오른쪽/아래/왼쪽`이다. 새 벽은 즉시 불변 `draftWallId`를 받는다. 명시 폐합 성공 시 서버는 clockwise canonical ring을 반환하고 화면은 각 벽의 `draftWallId → canonicalEdgeIndex/canonicalDirection → snapshotWallId` 매핑을 읽기 가능한 목록으로 보인다. `canonicalEdgeIndex`는 표시 순서일 뿐 문/창 anchor가 아니며, 문/창은 canonical 방향이 확정된 안정 wall ID만 참조한다.

| 행동 | 허용 상태 | 결과/복구 |
|---|---|---|
| 시작점 설정, 벽 추가 | not started, drawing open chain | 100 mm 이상 직교 벽만 추가. zero length/대각선/벽 수 초과는 목록에 추가하지 않고 오류·입력을 유지 |
| 마지막 벽 취소, 그리기 취소 | drawing open chain, closable | 마지막 확정 벽만 제거 또는 전체 open chain을 비운다. Draft 저장본은 사용자가 명시적으로 삭제하지 않는 한 유지 |
| 방 닫기 | closable | 마지막 끝점과 시작점을 수평/수직으로 연결하는 자동 closing wall이 유효할 때만 명시적으로 폐합. 서버가 canonical ring·wall ID mapping을 먼저 확정하고, 구조 요소가 이미 존재한 예외 복구에서는 방향 반전 wall의 offset을 `새 offset = 벽 길이 - 기존 offset - 폭`으로 원자 변환·재검사한다. 근접 클릭으로 암묵 폐합하지 않음 |
| 닫힌 ring의 선택 벽 길이 수정 | closed valid, closed invalid, structure placement, furniture placement | **제공하지 않음.** closing edge와 종속 anchor를 추측 보정하지 않는다. 길이를 바꾸려면 `방 다시 열기`를 사용한다. |
| 방 다시 열기 | closed valid, closed invalid, structure placement, furniture placement | 확인 뒤 기록된 closing wall을 제거하고 그 다음 벽부터 `drawing open chain` 순서로 재구성한다. 남은 `draftWallId`, 문/창·가구 레코드는 보존하되 구조/가구 편집·공개는 비활성화한다. open chain에서 길이를 고치면 그 벽의 끝점과 뒤따르는 꼭짓점을 재계산하며, 삭제 wall의 문/창은 dangling으로 남는다. 재폐합 뒤 canonical mapping·offset/keep-clear·모든 가구를 재검사해 `closed valid` 또는 `closed invalid`로 간다. 자동 이동/삭제는 없다. |
| 처음부터 다시 그리기 | 모든 Draft 상태 | 구조·가구·문/창이 사라질 영향을 확인하고 새 open chain으로 전환 |

open chain과 closed invalid는 Draft 저장·재진입만 가능하다. `closed valid`에서만 구조 요소와 가구를 추가하고 공개할 수 있다. 재폐합 뒤 같은 wall ID가 반대 canonical 방향이 되면 문/창 offset은 변환식을 적용한 결과가 화면·저장값 모두에 표시되며, 범위 밖이면 `검토 필요`로 공개를 막는다. self intersection, retraced/collinear edge, duplicate vertex, 닫기 불가, 방 밖 가구, dangling 문/창은 벽 목록·Canvas·오류 요약에 연결하고 공개만 막는다. 포인터·터치·키보드/낭독기 모두 벽 목록을 대체 조작면으로 사용한다.

## R4-A 후속 흐름: 입체 배치 미리보기

Post 또는 Proposal 상세에서만 `입체 배치 미리보기`를 열 수 있다. 2D가 기본 탭이고, R4-A는 방 shell과 모든 가구 footprint의 기본 높이 prism으로 x/y/yaw 관계만 보여 준다. 실제 높이·형상·문창 opening·가림·통로·안전 판단에는 사용할 수 없다는 고지를 항상 보인다. 원안/제안 3D 동시 비교는 제공하지 않는다.

`loading`, `renderer unavailable`, `context lost`, `performance fallback`, `invalid geometry`, `user chose 2D` 상태는 모두 같은 Snapshot/선택 맥락의 2D로 돌아가며 초점은 2D/3D 전환 제어로 복귀한다. 키보드 camera, reduced motion, `보기 초기화`, Canvas 밖 2D 값 표를 제공한다.

## 반응형·상태 공통 수용선

| 모드 | 정보 순서와 필수 행동 |
|---|---|
| compact 320~767 | Canvas 우선. 가구 목록·속성은 하나의 bottom sheet 또는 Canvas 뒤 흐름 영역. 저장/공개는 safe area를 침범하지 않는 고정 액션 영역. |
| medium 768~1023 | Canvas와 보조 패널을 세로 또는 가변 분할. 모든 편집 기능을 유지. |
| wide 1024 이상 | Canvas, 가구 목록/속성, 오류/저장 영역을 동시 표시 가능. |

어떤 모드에서도 전체 가로 스크롤 없이 필수 행동을 수행해야 한다. 저장 결과, 현재 선택·위치·회전·충돌은 조작 완료 또는 멈춤 시점에 live region으로 알리며 key repeat마다 과도하게 읽지 않는다. 명시 버튼은 키 단축키를 대체하지 않으며 키보드 도움말을 편집기 안에서 찾을 수 있어야 한다.
