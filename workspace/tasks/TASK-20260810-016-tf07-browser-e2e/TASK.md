# TASK-20260810-016: TF-07 Browser, API integration, and accessibility evidence

- Status: changes_requested
- Owner: Frontend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-014
- Blocks: TF-08 release readiness
- Files owned by this task: `tests/e2e/`, browser-test configuration under `tests/`, TASK-016 folder; app/API/UI source, manifests/lockfile, CI, docs and Figma excluded

## Goal

승인된 TF-03~06을 실제 브라우저/API 흐름으로 검증하고 viewport·zoom·keyboard·touch·자동/수동 접근성 증거를 만든다.

## Scope

### Included

- Draft 작성·저장·409 복구·게시, Comment/Proposal/비교/feedback/safety 핵심 흐름
- 320/768/1024/1440 viewport, 200/400% zoom, keyboard/focus/touch semantics
- browser/API fixtures, 자동 접근성 검사와 수동 증거 인덱스

### Excluded

- 제품 source/API/contracts/domain/migration 수정
- manifest/lockfile/CI/docs/Figma 수정; 새 dependency는 후속 TF-09 request만 작성
- production deployment, backup/restore/runbook(TF-08)

## Inputs and decisions

- TASK-002 UX/A11Y/Figma read-only handoff
- TASK-008/011/012/013/014 approved handoffs
- DEC-006~009, DEC-012, DEC-014

## Deliverables

- reproducible browser/API E2E suite and evidence index
- viewport/zoom/input/a11y result matrix
- TF-08 release-readiness handoff and exact dependency request or no-request declaration

## Acceptance criteria

- [x] F1~F5 critical flows run against the approved TASK-017 composed fixture with the TASK-018 runner; the exact F5 HTTP boundary limitation is recorded.
- [ ] keyboard, focus, touch, live-region and comparison text fallback pass — F1 touch Undo announces success but does not restore the deleted furniture DOM item (`TF07-MAJ-UNDO-01`).
- [ ] 320/768/1024/1440 and 200/400% browser-UI zoom evidence is recorded — all viewports pass; Chromium page scale reaches 200% but caps a requested 400% at 300%, and manual browser-UI/AT captures are NOT RUN.
- [x] manifests/lock/source outside ownership remain unchanged; dependency needs are requests only.

## Verification

TASK-017 supplied the approved composed lifecycle and TASK-018 supplied exact Playwright 1.57.0 with a verified Chromium executable. The lifecycle browser run reports 12 passed (including 1 expected failure) / 1 skipped: F1 save → 409 → recovery → publish, F1 touch activation, F2 comment, F3 proposal, F4 fallback, F5 shell controls, and four viewport captures passed. The expected-failure test proves `TF07-MAJ-UNDO-01`; the requested 400% Chromium page-scale probe executed and recorded 300%, so it is skipped rather than reported as a pass. Manual browser-UI zoom and AT inspection are not performed.

## Risks and open questions

- `TF07-MAJ-UNDO-01`: the composed web shell’s delete Undo updates only the live-region message; it does not restore the removed furniture DOM item. Product-source remediation and a rerun are required.
- Manual AT evidence requires an available browser and accessibility inspection surface. Chromium CDP page-scale is not a browser-UI zoom or an AT inspection surface, and its requested 400% scale caps at 300%.
- TASK-017 intentionally composes TF-03 HTTP routes only. F5 shell focus/live behavior ran in-browser and TF-04 feedback/safety services passed their focused fixtures, but a unified TF-04 HTTP flow is not available in this lifecycle.

## Next action

Return `TF07-MAJ-UNDO-01` to the Web source owner. After the genuine Undo restore behavior is available, rerun the lifecycle browser command and perform browser-UI 200%/400% plus manual AT capture on an inspection-capable surface. Do not move this task to `agent_review` before those conditions are evidenced.
