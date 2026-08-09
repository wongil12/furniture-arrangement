# TASK-20260810-018: TF-09D Playwright checkpoint

- Status: done
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-016 dependency request
- Blocks: TASK-20260810-016 browser execution
- Files owned by this task: root/test dependency manifests and scripts, `pnpm-lock.yaml`, this task folder

## Goal

Add the exact approved Playwright test runner dependency and verify reproducible availability.

## Scope

### Included

- Add exact `@playwright/test@1.57.0` at the narrowest suitable workspace scope.
- Verify frozen/offline install behavior, workspace resolution, supply-chain metadata, and browser binary availability.

### Excluded

- Browser scenario implementation, application code, contracts, migrations, docs, and Figma.

## Inputs and decisions

- Dependency request: `workspace/tasks/TASK-20260810-016-tf07-browser-e2e/artifacts/DEPENDENCY_REQUEST.md`.

## Deliverables

- Reproducible manifest/lockfile checkpoint and evidence under `artifacts/`.

## Acceptance criteria

- Exact package version is locked and resolvable.
- Frozen/offline checks are recorded.
- Browser executable availability is explicitly PASS or a precise blocker.

## Verification

- Package resolution, frozen/offline install, and runner version checks.

## Risks and open questions

- Browser binary download may require network access or an approved local cache.

## Next action

- Reviewer approved with Blocker 0 / Major 0. TASK-016 consumes the runner after TASK-017 is approved.
