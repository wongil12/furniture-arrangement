# Figma Artifact Index

Planner와 Designer가 생성하거나 수정한 Figma·FigJam 산출물을 추적한다.

## Access policy

- 쓰기 담당: Planner, Designer
- 읽기·검토: Frontend Developer, Backend Developer, Reviewer
- 연결 계정의 권한을 벗어난 파일은 수정하지 않는다.
- 핵심 요구사항, 결정, 접근성 기준과 개발 수용 조건은 저장소 문서에도 동기화한다.

## Artifacts

| 상태 | 유형 | 이름 | Figma URL | 담당 | 저장소 대응 문서 | 최종 수정일 |
|---|---|---|---|---|---|---|
| Planned | FigJam | Product discovery & user journey | - | Planner | `PROJECT_BRIEF.md` | - |
| Ready for review — frames authored and verified | Figma Design | Furniture Arrangement — MVP UX (TASK-20260807-002) | https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=0-1 | Designer | `workspace/tasks/TASK-20260807-002-design-ux/artifacts/SCREEN_INVENTORY.md`, `UX_SPEC.md`, `ACCESSIBILITY_SPEC.md`, `FIGMA_BUILD_STATE.json` | 2026-08-07 |

## Page and frame map

| 파일 | 페이지·프레임 | 목적 | 담당 | 관련 요구사항 |
|---|---|---|---|---|
| Furniture Arrangement — MVP UX (TASK-20260807-002) | [`MVP UX · TASK-002`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=0-1) | 12개 핵심 프레임의 단일 검토 페이지 | Designer | FR-01~15, FR-20, NFR-03 |
| 같은 파일 | [`00 / UX Overview`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=8-2) | IA, Create → Publish → Decide 여정 | Designer | F1~F5 |
| 같은 파일 | [`01 / My layouts / Wide`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=8-3) | ACTIVE/PUBLISHED Draft 재진입과 updatedAt snapshot cursor | Designer | FR-01/02/14, DEC-009 |
| 같은 파일 | [`02 / Draft editor / Wide`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=8-4) | 3열 편집, 선택·삭제, invalid-but-savable | Designer | FR-02~06/12~14 |
| 같은 파일 | [`03 / Draft editor / Compact`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=8-5) | 390 px Canvas, bottom sheet, 44 px action | Designer | FR-04/13, NFR-03 |
| 같은 파일 | [`04 / Post detail / Owner / Wide`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=8-6) | 원본, Feedback 결정, Proposal/Comment | Designer | FR-07~12/15/20 |
| 같은 파일 | [`05 / Post detail / Visitor / Compact`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=8-7) | 읽기 전용 원본, Proposal/Comment 진입 | Designer | FR-07~12/14 |
| 같은 파일 | [`06 / Proposal editor / Wide`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=8-8) | 구조·가구 불변, placement/rotation/description 편집 | Designer | FR-09/10/12~15 |
| 같은 파일 | [`07 / Comparison / Wide`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=8-9) | 동일 camera 원본/제안과 변경 표 | Designer | FR-11/13/14 |
| 같은 파일 | [`08 / Comparison / Compact`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=8-10) | 원본/제안 탭과 접근 가능한 변경 목록 | Designer | FR-11/13/14, NFR-03 |
| 같은 파일 | [`09 / Safety & publish dialogs`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=8-11) | 공개 확인, withdraw OTHER note, 신고 | Designer | FR-06/08/09/15 |
| 같은 파일 | [`10 / State matrix`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=8-12) | async/permission/conflict와 ACTIVE 삭제 lifecycle | Designer | FR-12~15, NFR-04 |
| 같은 파일 | [`11 / Accessibility annotations`](https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk?node-id=8-13) | focus, keyboard/touch, screen reader, zoom/contrast | Designer | NFR-03, WCAG 2.2 AA 목표 |

## Verification record

- FileKey `rNQLR1o4WMeVZTvb95zbTk`, page ID `0:1`에서 read/write, metadata, frame screenshot, 전체 page screenshot을 확인했다.
- 구조 QA: 12 frames, missing 0, test nodes 0, 각 frame child 5, text 60. 사용 font는 `Noto Sans KR` Regular/Medium/Bold뿐이다.
- 연결 복구 확인용 테스트 프레임은 생성·조회·스크린샷 후 삭제했으며 최종 파일에는 남아 있지 않다.
- 과거 두 read-only 장기 무응답은 역사적 blocker로 TASK handoff에 보존했다. 재개 작업에는 장기 대기가 없었고 `00`~`11`이 모두 작성·검증됐다.
- Reviewer 검토를 통과한 승인 산출물이며 Gmail 승인은 요구하지 않는다.
