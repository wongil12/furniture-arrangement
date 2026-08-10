# TASK-20260810-024: TF-08 release and observability evidence

- Status: ready
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-016, TASK-20260810-020, TASK-20260810-021, TASK-20260810-022
- Blocks: TF-08 release readiness
- Files owned by this task: `.github/workflows/release-*`, `tests/performance/load-*`, `scripts/verify-release-*`, this task folder

## Goal

Add non-live release aggregation and observability checks without claiming unexecuted cloud evidence.

## Scope

### Included

- Release evidence manifest, fail-closed required-gate aggregation, load-test template, redaction/alert ownership checks.

### Excluded

- Cloud deployment, alerts/on-call configuration, app source, manifests/lockfile, other performance recovery files, docs, Figma.

## Acceptance criteria

- Missing/NOT RUN required release evidence prevents a release-ready pass.
- Load and alert artifacts declare measurement/owner inputs rather than invent results.
- No live deployment or external service mutation occurs.

## Next action

- Backend Developer implements release aggregation and observability templates.
