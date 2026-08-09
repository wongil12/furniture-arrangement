# TF-09D Playwright checkpoint evidence

- Recorded: 2026-08-10 (Asia/Seoul)
- Toolchain: Node `24.14.0`, pnpm `11.16.0`
- Scope decision: root `devDependencies` is the narrowest valid scope because `tests/e2e/` is not a workspace package and the requested runner is consumed directly from the repository root.

## Exact resolution and supply chain

`package.json` pins `@playwright/test` to exactly `1.57.0`; `pnpm-lock.yaml` records the same importer specifier and version.

| Package | Locked version | Lockfile SHA-512 integrity | Notes |
| --- | --- | --- | --- |
| `@playwright/test` | `1.57.0` | `6TyEnHgd6SArQO8UO2OMTxshln3QMWBtPGrOCgs3wVEmQmwyuNtB10IZMfmYDE0riwNR1cu4q+pPcxMVtaG3TA==` | Apache-2.0; `playwright` bin; no package scripts |
| `playwright` | `1.57.0` | `ilYQj1s8sr2ppEJ2YVadYBN0Mb3mdo9J0wQ+UuDhzYqURwSoW4n1Xs5vs7ORwgDGmyEh33tRMeS8KhdkMoLXQw==` | Apache-2.0; requires `playwright@1.57.0`; optional Darwin-only `fsevents@2.3.2` |
| `playwright-core` | `1.57.0` | `agTcKlMw/mjBWOnD6kFZttAAGHgi/Nw0CZ2o6JqWSbMlI219lAFLZZCyqByTsvVAJq5XA5H8cA6PrvBRpBWEuQ==` | Apache-2.0; `playwright-core` bin; no package scripts |

`pnpm add --lockfile-only` reported `Lockfile passes supply-chain policies`. `package.json` SHA-256 is `7ddde8daf304cf1a12b2c0e67fbdc29d9f49df86f8141614e37092ce681bd443`; `pnpm-lock.yaml` SHA-256 is `d5be670f4d43e4a4b7c80a0436bbfddccb95b4525f711b5bef18fbe0cf14a48d`.

## Reproducibility checks

All commands used the approved Node 24.14.0 binary and pnpm 11.16.0 CLI.

| Check | Command | Result |
| --- | --- | --- |
| Normal frozen install | `CI=true node24 pnpm install --frozen-lockfile --force --ignore-scripts` | PASS — 6 workspace projects; lockfile unchanged |
| Warmed-store offline frozen install | `CI=true node24 pnpm install --frozen-lockfile --offline --ignore-scripts` | PASS — 6 workspace projects; completed in 204 ms |
| Local runner resolution | `CI=true node24 node_modules/@playwright/test/cli.js --version` | PASS — `Version 1.57.0` |
| TF-07 consumer fixture | `PLAYWRIGHT_BROWSERS_PATH=/private/tmp/furniture-tf018-playwright-browsers CI=true node24 node_modules/@playwright/test/cli.js test tests/e2e/tf07-browser.fixture.spec.ts --reporter=list` | PASS for runner invocation — 10 skipped because `TF07_WEB_ORIGIN` and `TF07_API_ORIGIN` are intentionally absent; no F1–F5 acceptance claimed |

The first unprivileged fixture attempt failed before test setup with macOS `MachPortRendezvous` permission denial. The approved rerun above started the local runner and produced the expected skip boundary; it is not a dependency or browser-download failure.

## Browser executable availability

| Check | Result |
| --- | --- |
| `playwright install chromium` into isolated `PLAYWRIGHT_BROWSERS_PATH=/private/tmp/furniture-tf018-playwright-browsers` | PASS — Chromium `143.0.7499.4` / Playwright build `1200`, ffmpeg `1011`, and Chromium headless shell `1200` downloaded |
| Node `chromium.launch({ headless: true })` | PASS — executable `/private/tmp/furniture-tf018-playwright-browsers/chromium-1200/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`; reported version `143.0.7499.4` |

The browser cache is deliberately temporary and not a committed CI cache configuration. TASK-017/runtime and the CI owner must provide a durable cache location and the five TF-07 composed-fixture variables (`TF07_WEB_ORIGIN`, `TF07_API_ORIGIN`, `TF07_DRAFT_ID`, `TF07_POST_ID`, `TF07_PROPOSAL_ID`) before browser scenario, viewport, zoom, or AT acceptance can run. Those items remain **NOT RUN**, not PASS.

## Final task checks

- `bash .codex/skills/furniture-task-workflow/scripts/task_audit.sh TASK-20260810-018-tf09d-playwright-checkpoint`: BLOCKED only on `task=agent_review index=ready`. This task must not edit the excluded global `workspace/tasks/INDEX.md`; the coordinator must synchronize that status before final audit PASS.
- `git diff --check`: PASS
