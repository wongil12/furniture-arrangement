# TF-06 Undo restoration verification

- Date: 2026-08-10 (Asia/Seoul)
- Status: Ready for review
- Finding addressed: `TF07-MAJ-UNDO-01`

## Source behavior

`apps/web/src/server/tf07-web.ts` retains the exact `<li>` selected for deletion with its original parent and next sibling. Confirmation removes only that node and creates one bounded Undo control. Undo reinserts the original node at its prior position, removes the consumed Undo control, then announces `삭제를 실행 취소했습니다`; it never emits that success announcement unless DOM restoration completed. Because the original node is restored under the delegated editor handler, its native button keyboard and touch activation semantics are retained.

## Focused regression coverage

`apps/web/src/server/tf07-undo.spec.ts` contains two Playwright cases:

1. Keyboard `Enter` confirms delete and Undo; it asserts removal, restored item visibility, the accurate live result, and focus on the restored operable object button.
2. A `hasTouch: true` 390×844 context taps delete and Undo; it asserts removal, DOM restoration, and the accurate live result.

## Reproducible commands and results

| Command | Result |
| --- | --- |
| `node apps/api/src/server/tf07-lifecycle.mjs --verify` | PASS — 12 composed runtime assertions. This strict compile path imports the changed Web shell. |
| `pnpm exec playwright test apps/web/src/server/tf07-undo.spec.ts --list` | PASS — 2 focused keyboard/touch tests discovered. |
| `node apps/api/src/server/tf07-lifecycle.mjs -- pnpm exec playwright test apps/web/src/server/tf07-undo.spec.ts` | NOT RUN — runtime launched and test discovery/transform began, but Playwright could not launch because `chromium_headless_shell` is absent from the local Playwright cache. This is an environment dependency, not a passing browser claim. |
| `git diff --check` | PASS |
| `.codex/skills/furniture-task-workflow/scripts/task_audit.sh TASK-20260810-019-tf06-undo-restoration` | EXPECTED synchronization finding — `TASK.md` is `agent_review` while parent-owned `workspace/tasks/INDEX.md` is still `ready`. TASK-019's explicit ownership restriction prohibits editing INDEX; parent must synchronize it before a clean audit. |

## Reviewer command

```sh
node apps/api/src/server/tf07-lifecycle.mjs -- pnpm exec playwright test apps/web/src/server/tf07-undo.spec.ts
```

Then rerun TASK-016's F1 browser coverage after its owner removes the intentionally failing remediation marker. TASK-019 deliberately does not modify TASK-016-owned evidence or tests.
