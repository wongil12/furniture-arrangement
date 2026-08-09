# TF-07 executable-fixture evidence

- Date: 2026-08-10 (Asia/Seoul)
- Status: **partial automated PASS; final acceptance blocked by `TF07-MAJ-UNDO-01` and browser-UI/AT evidence**
- Browser: cached Playwright Chromium 143.0.7499.4 / Playwright 1.57.0; the launcher supplies fresh loopback lifecycle instances.

## Executed

| Fixture | Exact command | Result | Count / scope |
|---|---|---|---|
| Matrix contract | `node --test tests/e2e/tf07-fixtures.test.mjs` | PASS | 2 tests; F1-F5 IDs and 320/768/1024/1440 + 200/400 matrix |
| Composed browser/API fixture | `PLAYWRIGHT_BROWSERS_PATH=/private/tmp/furniture-tf018-playwright-browsers TF07_EVIDENCE_DIR="$PWD/workspace/tasks/TASK-20260810-016-tf07-browser-e2e/artifacts/screenshots" node apps/api/src/server/tf07-lifecycle.mjs -- node_modules/@playwright/test/cli.js test tests/e2e/tf07-browser.fixture.spec.ts --reporter=list --workers=1` | PARTIAL PASS | 12 passed (including 1 expected failure) / 1 skipped |
| Focused API boundary fixtures | `bash tests/e2e/run-tf07-api-fixtures.sh` | PASS | 3 files / 36 tests: TF-03 Fastify routes plus TF-04 feedback/safety services |
| Ownership formatting | `git diff --check -- tests/e2e workspace/tasks/TASK-20260810-016-tf07-browser-e2e` | PASS | task-owned paths only |
| Task synchronization | `bash .codex/skills/furniture-task-workflow/scripts/task_audit.sh TASK-20260810-016-tf07-browser-e2e` | Expected coordinator follow-up | The pre-return audit passed while task/index were `in_progress`; after this task moved to `changes_requested`, the excluded `workspace/tasks/INDEX.md` remains `in_progress`. The audit correctly reports that mismatch until the coordinator synchronizes INDEX. |

The API fixture script invokes the installed local Vitest binary, not pnpm, so it neither installs packages nor reconciles manifests/lockfile.

## Flow and capture results

| Flow / matrix | Automated result | Evidence / exact boundary |
|---|---|---|
| F1 save → 409 recovery → publish | PASS | Browser request client receives 200, 409 `REVISION_CONFLICT`/current revision, 200 recovery, then 201 publish. |
| F1 keyboard, focus, live region | PASS | Arrow/Shift+Arrow, delete dialog, focus not `BODY`, delete/Undo announcements: `screenshots/f1-keyboard-focus-live.png`. |
| F1 touch semantics | **MAJOR residual** | Real Playwright `hasTouch: true` context at 390×844 taps delete/confirm/Undo and receives live messages. A `test.fail` expected-failure assertion proves Undo does not restore the furniture DOM item: `screenshots/f1-touch-390.png`, `screenshots/f1-touch-undo-expected-restore.png`; `TF07-MAJ-UNDO-01`. |
| F2 Post / Comment | PASS | API comment returns 201 and public-post shell renders: `screenshots/f2-post-comment.png`. |
| F3 derived Proposal | PASS | A new API proposal returns 201 and browser navigation shows original preservation: `screenshots/f3-proposal.png`. |
| F4 comparison | PASS | Keyboard moves original → proposal tab; x (mm)/rotation text-table fallback appears: `screenshots/f4-comparison-text-fallback.png`. |
| F5 feedback / safety | PARTIAL PASS | Shell planned-status/report-dialog focus passes: `screenshots/f5-feedback-safety.png`. TASK-017 intentionally has no unified TF-04 HTTP registration; focused TF-04 services passed separately. |
| 320 / 768 / 1024 / 1440 CSS px reflow | PASS | `documentElement.scrollWidth <= clientWidth` passes at all widths. Captures: `screenshots/viewport-320.png`, `viewport-768.png`, `viewport-1024.png`, `viewport-1440.png`. |
| Requested 200% Chromium page scale | PASS (automation only) | CDP page scale gives `visualViewport.scale === 2`: `screenshots/zoom-200-chromium-page-scale-200.png`. Not a browser-UI zoom or AT claim. |
| Requested 400% Chromium page scale | **SKIPPED, not PASS** | No-CSS/no-device-scale CDP request returns `visualViewport.scale === 3`: `screenshots/zoom-400-chromium-page-scale-300.png`; test reason `TF07_CHROMIUM_PAGE_SCALE_CAPPED:400:actual=300`. |

## Residual boundaries

- No axe scan is claimed: no axe package was requested or installed.
- No manual screen-reader/VoiceOver, physical-device touch, or browser-UI zoom inspection occurred.
- Chromium CDP page scale is recorded separately from browser-UI zoom. Requested 400% is a 300% cap, never a pass.
- `TF07-MAJ-UNDO-01` is product-source behavior outside TASK-016 ownership. Final browser acceptance awaits remediation and rerun; see `BROWSER_FINDINGS.md`.
