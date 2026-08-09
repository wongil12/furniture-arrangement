# Handoffs

## 2026-08-07: Designer → Reviewer/Frontend (Figma delivery complete)

- Status: Agent review
- Owner: Designer
- Next roles: Reviewer, Frontend Developer; Backend Developer는 계약 교차 확인
- Goal: 저장소 UX·접근성 계약과 동기화된 F1~F5 핵심 화면, 상태, 반응형, 안전 흐름을 구현·검토 가능한 Figma 기준으로 전달한다.
- Related sources: `artifacts/UX_SPEC.md`, `ACCESSIBILITY_SPEC.md`, `SCREEN_INVENTORY.md`, `DESIGN_DOC_RESOLUTION.md`, `FIGMA_BUILD_STATE.json`; shared `DECISIONS.md` DEC-002~009.
- Figma file: `https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk`; page `MVP UX · TASK-002` (`0:1`).
- Changed artifacts:
  - Figma `00 / UX Overview`~`11 / Accessibility annotations`: 내 배치, Draft wide/compact, Post owner/visitor, Proposal, comparison wide/compact, publish/safety dialogs, async/delete state matrix, accessibility annotations.
  - `workspace/shared/FIGMA_INDEX.md`: 페이지·12개 주요 프레임 링크와 검증 기록.
  - `artifacts/FIGMA_BUILD_STATE.json`: fileKey, page ID, 프레임 ID, 구조 QA 결과.
- Verification:
  - 각 프레임을 작성 직후 스크린샷으로 검토했고, 마지막 전체 페이지 스크린샷에서 3열 그리드와 프레임 오버플로를 확인했다.
  - 구조 QA는 frame 12, missing 0, test node 0, 각 frame child 5, text 60을 반환했다.
  - text font는 모두 `Noto Sans KR` Regular/Medium/Bold다.
  - `00`~`11` 이름·크기는 `SCREEN_INVENTORY.md`와 일치하며 Figma 전용 요구사항은 저장소 명세에도 존재한다.
- Known constraints:
  - 산출물은 구현 기준 wireframe이다. 제품 코드 기반 design token/component library가 없어 로컬 시각 상수로 일관성을 유지했으며, 하이파이 브랜드 UI 승인을 뜻하지 않는다.
  - 과거 Figma 장기 무응답은 해소됐다. 이번 재개 구간에는 장기 대기가 없었고, 접근성 프레임 첫 호출의 pluginData 호환 오류는 노드 생성 전 중단 후 sharedPluginData로 복구했다.
  - 사용자 Gmail 승인 전이므로 `approved`/`done` 또는 `docs/design/` 승격으로 표시하지 않는다.
- Completion condition:
  1. Reviewer가 저장소 명세와 Figma `00`~`11`의 범위·상태·접근성 일치를 확인한다.
  2. Blocker/Major가 없으면 TASK-002를 `user_approval` 준비 상태로 전환한다.
  3. Frontend는 breakpoint, 키보드, 좌표·단위, async/delete 상태를 명세대로 구현하고 불명확한 부분은 Designer에게 반환한다.
- Next action: Reviewer 독립 검토. 구현은 승인된 문서와 이 handoff를 기준으로 하되 사용자 승인 게이트를 우회하지 않는다.

## 2026-08-07: Designer → Reviewer/Frontend (Figma 연결 차단)

- Status: Blocked
- Owner: Designer
- Next roles: Reviewer, Frontend Developer, Backend Developer(계약 조정 확인)
- Goal: 승인된 F1~F5를 compact/medium/wide 화면, 입력 방식, 접근성, 오류·안전 상태로 구현 가능한 수준에서 전달한다.
- Inputs: `docs/product/PRODUCT_BRIEF.md`, `USER_FLOWS.md`, `REQUIREMENTS.md`, `ROADMAP.md`; `workspace/shared/DECISIONS.md` DEC-002~008; TASK-003 Backend 계약.
- Changed artifacts:
  - `artifacts/SCREEN_INVENTORY.md`: S-01~S-25, ACTIVE Draft 삭제 상태, Draft list item, breakpoint·상태·안전 흐름.
  - `artifacts/UX_SPEC.md`: F1~F5, ACTIVE Draft 가구·문·창 삭제/복구/geometry 검증, Draft 목록 DTO, withdraw OTHER note, Frontend 수용 기준.
  - `artifacts/ACCESSIBILITY_SPEC.md`: 삭제 초점, 키보드·터치·낭독기, Canvas 대체 표현, live region, A11Y-01~06.
  - `artifacts/DESIGN_DOC_RESOLUTION.md`: `UX-MAJ-01`, `BE-MAJ-01`, `BE-MAJ-03` 해결 위치와 남은 Backend handoff.
  - Figma Design: `Furniture Arrangement — MVP UX (TASK-20260807-002)` 생성 완료.
  - Figma fileKey: `rNQLR1o4WMeVZTvb95zbTk`.
  - Figma URL: `https://www.figma.com/design/rNQLR1o4WMeVZTvb95zbTk`.
- Verification:
  - 저장소 명세는 FR-01~15/20, NFR-01~04/06과 Backend의 401/403/404/409/422/429/503, Feedback revision, safety reason code에 대조했다.
  - R3-A/R4-A는 Core MVP 화면에 노출하지 않고 후속 확장 경계로 유지했다.
  - Reviewer `UX-MAJ-01`에 대해 ACTIVE 전용 삭제 control, confirm/10초 undo, 입력 방식, 삭제 뒤 초점, full geometry 재검증, save failure/409 입력 보존을 세 명세에 동기화했다.
  - TASK-003 교차 `BE-MAJ-01`의 `(createdAt DESC,id DESC)`·discriminated list item DTO와 `BE-MAJ-03`의 `OTHER.note` 소비 계약을 명시했다. Backend 문서 반영은 TASK-003 소유자 책임으로 남긴다.
- Known constraints:
  - Figma 파일 생성 API는 성공했지만 `use_figma`는 두 번 모두 응답을 반환하지 않았다.
  - 시도 1: 새 파일의 page/local variables/styles/한글 font를 읽는 read-only 호출. 약 1,690초 동안 결과·도구 오류 없이 대기 후 사용자 중단(`aborted by user`).
  - 시도 2: `editorType`, `fileKey`, page id/name/child count만 반환하는 최소 read-only 호출. 약 261초 동안 결과·도구 오류 없이 대기 후 사용자 중단(`aborted by user`).
  - 두 스크립트에는 create/edit/delete가 없었으므로 Figma 핵심 프레임은 미작성이다. 추가 Figma 호출은 하지 않는다.
  - 사용자 승인 전 `docs/design/` 승격과 Gmail 발송은 하지 않는다.
- Completion condition:
  1. Figma 핵심 화면 인벤토리 프레임과 링크가 `workspace/shared/FIGMA_INDEX.md`에 기록된다.
  2. 저장소 핵심 명세 3종과 해결 추적 문서, Figma frame 이름/범위가 일치한다.
  3. TASK/INDEX/STATUS가 `agent_review`로 동기화된다.
- Resume condition: 동일 fileKey에서 최소 `use_figma` 읽기 호출이 정상 결과를 반환하고, 작은 쓰기 배치가 생성 node ID를 반환해야 한다. 이후 `SCREEN_INVENTORY.md`의 핵심 프레임을 작은 배치로 작성·검증하고 Reviewer handoff를 갱신한다.
- Next action: 저장소 문서는 Reviewer가 `DESIGN_DOC_RESOLUTION.md` 기준으로 재검토할 수 있다. 전체 태스크는 Figma 연결 정상 확인 대기이며, 명세 4종은 완료 상태로 보존한다.

## 2026-08-07: Planner → Reviewer (Draft 목록 정렬 교차 조정)

- Status: Ready for document re-review; TASK-002 전체 Figma blocker는 유지
- Owner / next role: Planner → Reviewer
- Related decision: shared `DECISIONS.md` DEC-009 Proposed; `docs/product/REQUIREMENTS.md`의 공개·일반 목록 createdAt 기준은 변경하지 않음
- Changed artifacts: `UX_SPEC.md` 5.1/14, `SCREEN_INVENTORY.md` 5.3, `DESIGN_DOC_RESOLUTION.md`의 내 Draft 정렬·cursor 문구를 `(updatedAt DESC,id DESC)`와 owner/filter-bound server list snapshot으로 동기화했다.
- Verification: TASK-003 `API_CONTRACT.md`의 `GET /drafts` 정렬, 15분 membership snapshot, discriminated item DTO와 대조했다. 저장 중 cursor chain 중복·누락 없음 및 refresh의 최근 수정 반영을 UX에 명시했다.
- Known constraints: 이 예외는 소유자 전용 `내 배치` Draft 목록에만 적용한다. 공개 Post/일반 목록·댓글/Proposal 순서는 createdAt 기준을 유지한다. Figma는 호출하지 않았고 TASK-002의 전체 상태는 `blocked`다.
- Completion condition: Reviewer가 DEC-009↔TASK-002 UX↔TASK-003 Backend의 `updatedAt,id` 정렬·cursor 의미가 일치하고, Figma 차단이 문서 재검토와 분리되어 표시되는지 확인한다.
- Next action: 문서 재검토 결과와 별개로 Figma 연결 정상화 뒤에만 전체 TASK-002를 `agent_review`로 전환한다.
