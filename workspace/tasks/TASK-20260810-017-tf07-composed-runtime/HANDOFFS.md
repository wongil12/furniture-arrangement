# Handoff: TASK-20260810-017 TF-07 composed runtime

- From: Backend Developer
- To: Reviewer
- Date: 2026-08-10
- Status: Ready for review

## Goal

Provide TASK-016 one deterministic Web/API fixture lifecycle without changing a product contract or dependency manifest.

## Inputs and decisions

- [TASK.md](TASK.md), completed TASK-011/012/014, and DEC-012/DEC-014.
- The seed uses only existing TF-03 `POST /api/v1/drafts`, `POST /api/v1/drafts/:id/publish`, `GET /api/v1/posts/:id`, and `POST /api/v1/posts/:id/proposals` routes.

## Changed artifacts

- `apps/api/src/server/tf07-lifecycle.mjs`
- `apps/api/src/server/tf07-runtime.ts`
- `apps/web/src/server/tf07-web.ts`
- `artifacts/LIFECYCLE_VERIFICATION.md`

## Verification

- `node apps/api/src/server/tf07-lifecycle.mjs --verify` passed 12 assertions, including an editable Draft and both port releases.
- A bounded child command received all five emitted values.
- `node apps/api/src/server/tf07-signal-verification.mjs` passed 24 assertions: SIGINT and SIGTERM each terminate the child, close both service ports, remove the new temporary compile directory, and leave the launcher with exit code 130/143 respectively.
- Direct affected API suite passed: 6 files / 29 tests.

## Known constraints and open questions

- The current local Node/pnpm package command attempted an unapproved modules-directory purge, so the existing test script was not used; the same affected Vitest suite was run directly instead. No manifest or lockfile edit is part of this task.
- Browser, AT, viewport, and real zoom evidence are explicitly NOT RUN here; TASK-016 owns that evidence and its browser runner checkpoint.

## Acceptance criteria

- One bounded launcher starts both services, emits `TF07_WEB_ORIGIN`, `TF07_API_ORIGIN`, `TF07_DRAFT_ID`, `TF07_POST_ID`, and `TF07_PROPOSAL_ID`, and cleans up on child exit, SIGINT, or SIGTERM. Signal exit statuses are SIGINT=130 and SIGTERM=143 after child/server/temp cleanup.
- The seed follows existing public HTTP contracts and has no schema/contract drift.
- Lifecycle verification confirms both service ports are released.

## Next action

Reviewer: run `node apps/api/src/server/tf07-lifecycle.mjs --verify`, inspect the route-only seeding and shutdown behavior, then approve or return findings. After approval, TASK-016 can invoke a browser runner as a bounded child: `node apps/api/src/server/tf07-lifecycle.mjs -- pnpm exec playwright test tests/e2e/tf07-browser.fixture.spec.ts`.
