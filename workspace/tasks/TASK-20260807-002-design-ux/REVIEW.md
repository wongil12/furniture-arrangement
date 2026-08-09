# Reviewer final review report

- Reviewer: Reviewer
- Reviewed at: 2026-08-07
- Verdict: **Ready for user approval**
- Finding count: Blocker 0 / Major 0 / Minor 4 / Suggestion 1
- Scope: TASK-002 UX·접근성·화면·해결 추적 문서, TASK/HANDOFFS, `FIGMA_BUILD_STATE.json`, shared 결정·상태·Figma 인덱스, Figma `MVP UX · TASK-002` 페이지의 `00`~`11` 프레임
- Review mode: 저장소 정적 대조 + Figma metadata/screenshot 읽기 전용 검증. Figma와 제품 코드·다른 역할 산출물은 수정하지 않았다.

## Verdict rationale

이전 승인 차단 finding이었던 ACTIVE Draft 객체 삭제 경로, Draft 목록 정렬·cursor/DTO, withdraw `OTHER.note` 계약은 저장소 UX·접근성·화면 명세와 승인된 Backend 계약에 일치한다. Figma에는 fileKey `rNQLR1o4WMeVZTvb95zbTk`, page `0:1` 아래 `00`~`11` 프레임 12개가 실제로 존재하며 wide/compact 편집, Post, Proposal, 비교, 안전 dialog, async/delete 상태, 접근성 주석을 읽을 수 있다. 따라서 과거의 “파일만 있고 프레임 미작성” Blocker는 해결됐다.

아래 Minor는 구현 전에 정리하면 추적성과 상태 표현이 좋아지지만, 현재 normative Markdown 명세가 누락된 동작을 보존하고 있어 사용자 승인 요청을 막지는 않는다. Reviewer verdict는 최종 승인이 아니며 같은 Gmail 스레드의 사용자 명시 승인 전에는 `approved`/`done` 전환이나 `docs/` 승격을 할 수 없다.

## Resolved findings

| 이전 finding | 판정 | 확인 근거 |
|---|---|---|
| `UX-MAJ-01` ACTIVE Draft 객체 제거 | **Resolved** | `UX_SPEC.md` 5.4, `ACCESSIBILITY_SPEC.md` 3~9/12, `SCREEN_INVENTORY.md` S-25/5.2와 Figma `02`, `03`, `10`, `11`이 대상명 삭제 control, 취소 우선 확인, 10초 undo, 초점 fallback, full geometry 재검증, 저장 실패/409 입력 보존을 같은 의미로 사용한다. |
| 교차 `BE-MAJ-01` Draft 목록 정렬·DTO | **Resolved** | DEC-009 Accepted, UX 5.1/14, 화면 5.3, 완료된 TASK-003 계약과 Figma `01`이 소유자 Draft의 `(updatedAt DESC,id DESC)` 및 owner/filter-bound snapshot cursor, ACTIVE/PUBLISHED 분기, 카드별 추가 조회 없음에 일치한다. 공개·일반 목록의 createdAt 기준은 유지된다. |
| 교차 `BE-MAJ-03` withdraw `OTHER.note` | **Resolved** | UX 10.2/14, 접근성 A11Y-06, 화면 6, 완료된 TASK-003 계약과 Figma `09`가 OTHER에서만 trim 1~500 code point note, 실패 입력 보존, public/log 미노출을 보장한다. |
| Figma 핵심 프레임 미작성 | **Resolved** | live metadata에서 page `0:1`의 frame `8:2`~`8:13` 12개를 확인했고 각 프레임을 직접 screenshot 검토했다. 과거 연결 무응답은 현재 deliverable을 막지 않는다. |

## Blocker

없음.

## Major

없음.

## Minor

### FIGMA-MIN-01 — 화면 인벤토리가 선언한 세 대표 상태가 실제 프레임과 완전히 일치하지 않는다

- 근거: `SCREEN_INVENTORY.md` 2절은 `01 / My layouts / Wide`에 empty inset, `06 / Proposal editor / Wide`에 invalid 상태, `09 / Safety & publish dialogs`에 S-15 동일 배치 확인을 포함한다고 선언한다. 실제 screenshot에서 `01`은 ready 카드만, `06`은 `문제 0개`, `09`는 공개 확인·공개 중단·신고 세 dialog만 보인다. S-15는 `06`의 “동일 배치면 S-15 확인” 주석으로만 참조된다.
- 재현 절차: Figma node `8:3`, `8:8`, `8:11`을 열어 각 프레임의 시각 상태를 `SCREEN_INVENTORY.md` 2절의 “포함 화면/상태” 열과 대조한다.
- 기대 동작: 해당 대표 상태를 프레임에 실제로 추가하거나, 현재 프레임이 보여 주는 범위로 인벤토리 표현을 좁혀 저장소와 Figma의 선언을 일치시킨다. S-15를 별도 시각화하지 않을 경우 normative dialog 문구·초점·action은 UX/접근성 명세가 최종 기준임을 handoff에 명시한다.
- 담당 역할: Designer

### UX-MIN-02 — 400/413과 로그인 사용자의 안전 dependency 503 복구가 화면 계약에 완전히 매핑되지 않았다

- 근거: `SCREEN_INVENTORY.md` 5.1은 401/403/404/409/422/429와 anonymous report 503을 열거하지만 공통 400/413 상태가 없다. `UX_SPEC.md` 10.2는 withdraw 400 입력 보존을 일부 다루고 10.3의 503 문구는 비로그인 신고에만 맞는다. 완료된 Backend 계약은 malformed/금지 필드 400, body 상한 초과 413, 로그인 Comment/Proposal/Report의 rate-limit dependency 503도 정의한다. Figma `10`의 “actor/error code별 복구” 주석은 방향은 맞지만 구체적 문구와 입력 보존 계약을 대신하지 않는다.
- 재현 절차: 로그인 사용자의 신고 중 rate-limit store를 중단하거나 Draft/Comment 요청을 256 KiB보다 크게 보내 413을 발생시킨다.
- 기대 동작: 400/413의 입력 보존·수정/축소 안내와 actor별 503 문구를 공통 상태표 및 Frontend 수용 기준에 명시한다. 로그인으로 해결되지 않는 503에는 로그인 CTA를 제시하지 않는다.
- 담당 역할: Designer, Frontend Developer; 안전한 오류 code 확인은 Backend Developer

### UX-MIN-03 — R3-A Designer Shape spike의 후속 태스크와 증거 소유자가 추적되지 않는다

- 근거: 승인된 Roadmap과 DEC-008은 R3-A에서 canonical wall mapping, `방 다시 열기`, open/invalid 복구, pointer/touch/keyboard 6벽 L자 과업을 요구한다. TASK-002는 Core MVP에서 R3-A/R4-A를 숨긴다는 올바른 경계만 두며 별도 spike task ID와 Designer 증거 위치는 없다.
- 재현 절차: Roadmap R3-A의 Designer 완료 조건에서 현재 task index의 후속 태스크와 Figma/저장소 증거 소유자를 추적한다.
- 기대 동작: Core MVP 제외는 유지하되 R3-A를 승격할 때 사용할 태스크 ID, 입력 방식별 수용 시나리오, Figma/저장소 증거 소유자를 후속 계획에 연결한다.
- 담당 역할: Planner, Designer

### UX-MIN-04 — 해결 추적의 source/handoff 메타데이터가 현재 승인 상태보다 뒤처져 있다

- 근거: `UX_SPEC.md`의 Product baseline은 DEC-002~008만 가리키지만 본문은 DEC-009의 updatedAt 예외를 사용한다. `DESIGN_DOC_RESOLUTION.md`의 withdraw 행은 Backend가 request/fact/audit·validation·redaction·시험을 아직 반영해야 한다고 적지만 TASK-003은 사용자 승인과 docs 승격까지 완료됐다. Source review도 최신 final review가 아니라 이전 Changes requested를 가리킨다.
- 재현 절차: 새 구현 담당자가 UX 문서 머리말과 해결 추적 표만 따라 현재 normative 결정 및 Backend handoff 상태를 판단한다.
- 기대 동작: UX source에 DEC-009을 포함하고 완료된 Backend handoff를 `해결`로 갱신하며, 해결 추적의 source review를 이 최종 리뷰로 맞춘다.
- 담당 역할: Designer

## Suggestion

### UX-SUG-01 — 수동 접근성 증거의 지원 조합을 고정한다

구현 handoff 전에 최소 브라우저·OS·화면낭독기·모바일 조합과 증거 형식(버전, 영상/로그, 실패 기준)을 정하면 A11Y-01~06의 재현성이 높아진다. Figma `11`은 focus/keyboard/touch/screen reader/zoom 계약을 충분히 요약하지만 실제 보조기술 동작을 검증한 증거는 아니다.

## Figma verification

- Live metadata: `MVP UX · TASK-002` page `0:1` 아래 frame `8:2`~`8:13` 12개, 누락 0. 이름과 크기는 `FIGMA_BUILD_STATE.json` 및 `FIGMA_INDEX.md`와 일치한다.
- Structure: 각 top-level frame은 직접 child 5개이고 전체 text node는 60개다. 테스트 frame은 metadata에 없으며 build state의 `testNodes: 0`과 일치한다.
- Visual: 12개 frame screenshot을 각각 읽기 전용으로 검토했다. 텍스트 잘림·frame overflow·겹침은 발견하지 못했다. wide 1440 기준과 compact 390 기준, 3열/단일 열, 비교 tab/동기 camera, 안전 note 비노출, 삭제 lifecycle, 접근성 주석을 판독할 수 있다.
- Font: `FIGMA_BUILD_STATE.json`, TASK/HANDOFFS, `FIGMA_INDEX.md`가 Noto Sans KR Regular/Medium/Bold만 사용했다고 동일하게 기록하며 화면의 한글 glyph 손상은 보이지 않는다.
- Scope: 이 산출물은 구현 기준 wireframe이며 하이파이 브랜드 UI나 실제 interaction prototype 승인으로 해석하지 않는다. 모든 API 오류·키보드·낭독기 수용 기준의 최종 텍스트 기준은 UX/접근성 문서다.

## Approval readiness and Gmail scope

TASK-002는 Blocker 0 / Major 0이므로 상태 원본을 `user_approval`로 전환하고 Gmail 승인 요청을 준비할 수 있다. 이 전환과 메일 발송은 Reviewer가 수행하지 않는다.

승인 메일은 새 TASK-002 스레드에서 제목 `[Furniture][Approval][TASK-20260807-002-design-ux]`를 사용하고 다음 범위를 명시해야 한다.

1. 저장소 산출물: `UX_SPEC.md`, `ACCESSIBILITY_SPEC.md`, `SCREEN_INVENTORY.md`, `DESIGN_DOC_RESOLUTION.md`, `FIGMA_BUILD_STATE.json` 및 이 Reviewer report.
2. Figma 산출물: fileKey `rNQLR1o4WMeVZTvb95zbTk`, page `MVP UX · TASK-002` (`0:1`), frame `00`~`11` (`8:2`~`8:13`).
3. 승인 의미: Core MVP F1~F5의 UX·접근성·구현 기준 wireframe 승인. 하이파이 브랜드 UI, 실제 Frontend/Backend 구현, TASK-004 기술 기반, R3-A/R4-A 후속 spike는 범위 밖이다.
4. 알려진 비차단 사항: 위 Minor 4건은 구현 전 추적·정리 대상이며, 사용자 승인이 이 finding을 자동으로 해결하거나 범위 밖 기능을 승인하는 것으로 해석되지 않는다.

수신자는 연결 계정 자신을 뜻하는 `me`를 사용하고 실제 이메일 주소를 저장소에 기록하지 않는다. 같은 Gmail 스레드에서 연결 계정 소유자가 조건 없이 `승인` 또는 `APPROVE`라고 회신한 경우에만 승인 증빙으로 인정한다. 회신 전에는 `APPROVAL.md`를 승인 완료로 기록하거나 `docs/`로 승격하지 않는다.

## Verification performed

- root AGENTS, shared session/brief/status/decisions/Figma index, TASK/INDEX/HANDOFFS, build state, UX·접근성·화면·해결 추적, 승인 placeholder를 대조했다.
- live Figma page metadata와 12개 frame screenshot을 직접 확인했다. Figma write, node 생성·수정·삭제는 수행하지 않았다.
- 저장소에 Git metadata가 없어 VCS diff는 열람할 수 없었다. 현재 본문, 변경 추적, handoff, live Figma 상태를 직접 비교했다.
- Gmail 발송, 사용자 승인 판정, `docs/` 승격, TASK/INDEX/shared STATUS 변경은 수행하지 않았다.

## Final gate

- Repository UX documents: **Ready for user approval**
- Figma deliverable: **Ready for user approval**
- Overall TASK-002: **Ready for user approval**
- User Gmail approval: **Pending — separate final gate**
