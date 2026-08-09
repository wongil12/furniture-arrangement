# TF03-MAJ-01 resolution

- Finding: `TF03-MAJ-01`
- Submitted: 2026-08-10
- Status: Ready for independent re-review

## Resolution

`replayBeforeQuota()` serializes each `{store, scope, operation, Idempotency-Key}` command. It validates the key and resolves an existing record before calling `FeedbackCreationQuota.reserve()`. An equal request hash returns the stored 201 result; a different hash returns `409 IDEMPOTENCY_KEY_REUSED`, with neither path consulting quota. A new command alone reserves quota, then enters its content transaction. The transaction rechecks the record before creating content, while the store-key serialization prevents two concurrent same-key requests from each reserving quota.

`PostService.createComment()` and `ProposalService.create()` now use that boundary. Quota remains outside the new-command content transaction, so rate-limit and outage failures still leave Feedback, Comment/Proposal, and idempotency state unchanged.

## Route/injection evidence

- Comment: successful 201, then same key/body during quota `RATE` returns the original 201 with `meta.replay=true` and keeps reserve calls at 1; changed body returns 409 and also keeps calls at 1; a fresh key returns 429 and raises calls to 2.
- Proposal: successful 201, then same key/body during quota `OUTAGE` returns the original 201 with `meta.replay=true` and keeps calls at 3; changed body returns 409 and keeps calls at 3; a fresh key returns 503 and raises calls to 4.
- Concurrent same-key Comment injection holds the first reserve, starts a retry, releases the reserve, and gets one created plus one replayed 201 with exactly one quota reservation and one Comment row.

## Verification

| Command | Result |
|---|---|
| `../../node_modules/.bin/tsc --project src/modules/drafts/tsconfig.tf03-test.json --noEmit` from `apps/api` | PASS — 0 diagnostics |
| `node_modules/.bin/vitest run src/modules/drafts src/modules/posts src/modules/proposals src/modules/comparison` from `apps/api` | PASS — 6 files / 29 tests |
| exact TF-03 compiler arguments to `.tf03-dist`, then production coverage verifier | PASS — TF-03 19 sources / 57 artifacts; inherited TF-04 28 / 84; no test artifacts |
| `git diff --check` | PASS |

The normal pnpm package-script baseline remains `NOT RUN` on this Node 22 host (approved baseline: Node 24). Docker, Podman, `psql`, and `TEST_DATABASE_URL` remain absent, so exact PostgreSQL 18.4 is `NOT RUN` and CI must continue to fail closed.
