# TASK-20260810-019: TF-06 Undo restoration regression

- Status: done
- Owner: Frontend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-014, TASK-20260810-017, TASK-20260810-016 finding TF07-MAJ-UNDO-01
- Blocks: TASK-20260810-016
- Files owned by this task: `apps/web/src/server/tf07-web.ts`, focused Web tests in `apps/web/`, this task folder

## Goal

Restore the actually deleted furniture item when Undo is activated; never announce restoration without restoring DOM state.

## Scope

### Included

- Fix the TF-07 Web shell's delete/Undo state transition.
- Add focused keyboard and touch-compatible regression coverage.

### Excluded

- API/contracts/domain/manifests/lockfile/CI/docs/Figma and TASK-016 evidence edits.

## Inputs and decisions

- Finding: `workspace/tasks/TASK-20260810-016-tf07-browser-e2e/artifacts/BROWSER_FINDINGS.md`.

## Deliverables

- Source fix, focused test, verification evidence, and Reviewer handoff.

## Acceptance criteria

- Delete removes exactly the selected item.
- Immediate Undo restores the same item and announces an accurate result.
- Keyboard and touch activation retain operable semantics.

## Verification

- Focused source test plus TASK-017 base lifecycle.

## Risks and open questions

- Undo history remains intentionally bounded to the immediately preceding delete command.

## Next action

- Reviewer approved with Blocker 0 / Major 0. TASK-016 reruns the browser suite with a real restoration assertion.
