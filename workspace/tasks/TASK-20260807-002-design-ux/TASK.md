# TASK-20260807-002: MVP UX·접근성·Figma 명세

- Status: done
- Owner: Designer
- Reviewer: Reviewer
- Created: 2026-08-07
- Updated: 2026-08-07
- Depends on: TASK-20260807-001
- Blocks: Frontend 구현, 계약 조정
- Files owned: 이 태스크 폴더, `workspace/shared/FIGMA_INDEX.md`, 연결된 프로젝트 Figma 파일

## Goal

승인된 F1~F5 흐름과 Feedback 상태를 화면·컴포넌트·상태·반응형·접근성 수준으로 명세하고 Figma에 직접 작성한다.

## Deliverables

- `artifacts/UX_SPEC.md`
- `artifacts/ACCESSIBILITY_SPEC.md`
- `artifacts/SCREEN_INVENTORY.md`
- `artifacts/DESIGN_DOC_RESOLUTION.md`
- `artifacts/FIGMA_BUILD_STATE.json`
- Figma 디자인 파일 및 `FIGMA_INDEX.md` 링크
- Backend/Frontend handoff

## Acceptance criteria

- compact/medium/wide 화면과 loading/error/empty/permission/conflict 상태가 정의된다.
- 포인터·터치·키보드·화면낭독기 동등 경로가 정의된다.
- 편집, 공개 확인, 댓글, Proposal, 비교, Feedback planned/declined, withdraw/report 흐름이 포함된다.
- Figma 링크와 저장소 명세가 동기화된다.

## Next action

사용자 Gmail 승인을 기록하고 디자인 문서를 `docs/design/`으로 승격했다. 승인된 Figma handoff를 Frontend 구현 입력으로 사용한다.

## Progress

- [x] `artifacts/UX_SPEC.md`
- [x] `artifacts/ACCESSIBILITY_SPEC.md`
- [x] `artifacts/SCREEN_INVENTORY.md`
- [x] Reviewer `UX-MAJ-01` 및 TASK-003 교차 Major의 Designer 문서 반영
- [x] `artifacts/DESIGN_DOC_RESOLUTION.md` 해결 추적
- [x] 새 Figma Design 파일 생성
- [x] Figma 핵심 화면 인벤토리 프레임 작성·검증
- [x] `workspace/shared/FIGMA_INDEX.md`에 파일·페이지·주요 프레임 링크 기록
- [x] 저장소 문서 Reviewer 재검토 handoff 준비
- [x] Figma 포함 전체 Reviewer handoff

## Figma verification

- Figma file: `Furniture Arrangement — MVP UX (TASK-20260807-002)`
- fileKey: `rNQLR1o4WMeVZTvb95zbTk`
- page: `MVP UX · TASK-002` (`0:1`)
- `00`~`11` 프레임 12개를 작은 배치로 작성하고 각 프레임 및 전체 페이지 스크린샷을 검토했다.
- 구조 QA: frame 12, 누락 0, 테스트 노드 0, 각 프레임 child 5, text 60. 모든 text는 `Noto Sans KR` Regular/Medium/Bold다.
- 연결 복구 뒤 최소 읽기, 테스트 프레임 생성, metadata/screenshot, 테스트 프레임 삭제가 모두 성공했다. 접근성 프레임의 첫 쓰기는 지원되지 않는 pluginData API로 노드 생성 전에 즉시 중단됐고 sharedPluginData로 재실행해 성공했다. 장기 대기는 없었다.
- 상세 ID와 링크는 `artifacts/FIGMA_BUILD_STATE.json`, `workspace/shared/FIGMA_INDEX.md`에 기록한다.
