# TF-07 composed runtime verification

- Date: 2026-08-10
- Status: PASS for the owned lifecycle; browser/AT evidence is NOT RUN (TASK-016).

## Reproducible commands

```sh
node apps/api/src/server/tf07-lifecycle.mjs --verify
node apps/api/src/server/tf07-lifecycle.mjs -- node -e "for (const name of ['TF07_WEB_ORIGIN','TF07_API_ORIGIN','TF07_DRAFT_ID','TF07_POST_ID','TF07_PROPOSAL_ID']) { if (!process.env[name]) throw new Error(name); }"
node apps/api/src/server/tf07-signal-verification.mjs
node apps/api/node_modules/vitest/vitest.mjs run apps/api/src/modules/drafts apps/api/src/modules/posts apps/api/src/modules/proposals apps/api/src/modules/comparison
git diff --check
```

## Results

| Check | Result |
| --- | --- |
| Runtime compile and seed | PASS — one editable Draft plus a separate Draft → published Post → proposal chain |
| Required environment values | PASS — `draft-0001`, `post-0001`, `proposal-0001`; origins use fresh loopback ports |
| Approved HTTP seed route sequence | PASS — draft create, publish, Post read, proposal create |
| Web shell reads | PASS — editor and comparison pages |
| Base lifecycle assertion total | PASS — 12 assertions (`tf07-lifecycle.mjs --verify`) |
| Deterministic shutdown | PASS — API and Web origins reject connections after close |
| Bounded child SIGINT/SIGTERM cleanup | PASS — 24 assertions: the fixture child records each delivered signal, launcher exits after cleanup with 130/143, both origins reject connections, and each new `furniture-tf07-runtime-*` directory is removed |
| Affected TF-03 suite | PASS — 6 files / 29 tests |
| `pnpm --filter …` scripts | NOT RUN — local pnpm attempted a modules-directory purge due a concurrent dependency checkpoint; direct Vitest was used without altering manifests/lockfile |
| Playwright/browser/AT/viewport/real zoom | NOT RUN — TASK-016 ownership |

## Consumption

The launcher emits the five values and keeps both services alive only for the supplied child command. For example, once the approved browser runner is available:

```sh
node apps/api/src/server/tf07-lifecycle.mjs -- pnpm exec playwright test tests/e2e/tf07-browser.fixture.spec.ts
```

It closes both servers and removes its OS temporary compilation directory whether the child succeeds, fails, or the launcher receives SIGINT/SIGTERM. In child-runner mode it forwards the signal to the child, waits for that child and both servers to close, removes the temporary compilation directory, and then exits 130 for SIGINT or 143 for SIGTERM.
