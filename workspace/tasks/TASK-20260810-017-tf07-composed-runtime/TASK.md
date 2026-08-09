# TASK-20260810-017: TF-07 composed runtime

- Status: done
- Owner: Backend Developer
- Contributors: Frontend Developer
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-011, TASK-20260810-012, TASK-20260810-014
- Blocks: TASK-20260810-016
- Files owned by this task: `apps/api/src/server/`, `apps/web/src/server/`, this task folder

## Goal

Provide a bounded, seedable Web/API lifecycle for TF-07 browser tests.

## Scope

### Included

- Start and stop both local HTTP services with one bounded command.
- Seed an approved draft, post, and proposal lifecycle.
- Emit `TF07_WEB_ORIGIN`, `TF07_API_ORIGIN`, `TF07_DRAFT_ID`, `TF07_POST_ID`, and `TF07_PROPOSAL_ID`.

### Excluded

- Contract/domain/migration changes, dependency manifests, CI, docs, and Figma.

## Inputs and decisions

- Use only approved routes and contracts from completed TF-03/TF-04 work.
- Preserve fail-closed behavior and deterministic cleanup.

## Deliverables

- Seedable API/Web entrypoints and lifecycle verification.
- Evidence under `artifacts/`.

## Acceptance criteria

- One bounded command starts both services and emits all five stable values.
- Seed fixtures use approved routes without contract drift.
- Shutdown releases ports and temporary resources.

## Verification

- Deterministic lifecycle test and existing affected tests/build.

## Implementation summary

- `apps/api/src/server/tf07-lifecycle.mjs` is the single bounded launcher. It compiles the owned runtime into an OS temporary directory, starts the composed services, emits the five `TF07_*` values, runs an optional child command with those values, and always closes services and removes the temporary directory.
- `apps/api/src/server/tf07-runtime.ts` starts the approved TF-03 Fastify boundary, seeds the draft → publish → proposal lifecycle only through approved HTTP routes, and exposes a deterministic in-memory principal adapter for the fixture.
- `apps/web/src/server/tf07-web.ts` provides the minimal same-origin HTTP shell for the approved TF-06 editor, public post/proposal, comparison, feedback, and safety presentation needed by TASK-016 selectors.

## Verification result

- PASS: `node apps/api/src/server/tf07-lifecycle.mjs --verify` — 12 assertions: five non-empty values, an editable Draft, seeded public Post/Proposal reads, editor/comparison shell reads, and API/Web port release after shutdown.
- PASS: `node apps/api/src/server/tf07-lifecycle.mjs -- node -e "…required TF07 values…"` — emitted and passed all five values to a bounded child command.
- PASS: `node apps/api/src/server/tf07-signal-verification.mjs` — 24 assertions across SIGINT and SIGTERM: child receives the signal, launcher waits for cleanup and exits 130/143, API/Web ports reject new connections, and no newly created runtime temporary directory remains.
- PASS: direct affected API suite — 6 files / 29 tests.
- NOT RUN: actual Playwright/browser/AT/viewport/zoom evidence remains TASK-016 scope and requires its runner checkpoint.

## Risks and open questions

- The current web package may require a minimal HTTP shell around existing UI modules.

## Next action

- Reviewer approved with Blocker 0 / Major 0. TASK-016 consumes the bounded fixture lifecycle.
