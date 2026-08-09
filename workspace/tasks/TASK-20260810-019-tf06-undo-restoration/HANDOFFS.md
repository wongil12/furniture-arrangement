# Handoffs

## Frontend Developer → Reviewer

- Requirement: `TF07-MAJ-UNDO-01`
- Changes and verification: `apps/web/src/server/tf07-web.ts` now records the exact deleted list item, parent, and next sibling for the one-command Undo history; Undo reinserts that item before announcing `삭제를 실행 취소했습니다`, removes its consumed control, and focuses the restored keyboard-operable object button. `apps/web/src/server/tf07-undo.spec.ts` covers keyboard and touch delete → Undo DOM restoration. `node apps/api/src/server/tf07-lifecycle.mjs --verify` passed 12 assertions; focused Playwright discovery found 2 tests; `git diff --check` passed. The exact task audit correctly reports the parent-owned `INDEX.md` still says `ready`; this task's explicit ownership restriction prohibits synchronizing it here.
- Constraints: no API/contracts/domain/manifests/lockfile/CI/docs/Figma/TASK-016 edits. The focused browser run is `NOT RUN` because this machine lacks Playwright's Chromium executable; see `artifacts/UNDO_VERIFICATION.md`.
- Completion: Reviewer runs the focused browser test in a browser-enabled environment and confirms the existing TASK-016 F1 restoration coverage against the repaired shell.
