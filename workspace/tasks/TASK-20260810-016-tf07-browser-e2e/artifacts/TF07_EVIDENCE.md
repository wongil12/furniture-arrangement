# TF-07 executable-fixture evidence

- Date: 2026-08-10
- Status: **partial PASS / final browser acceptance NOT RUN**

## Executed

| Fixture | Command | Result | Count / scope |
|---|---|---|---|
| Dependency-free matrix contract | `node --test tests/e2e/tf07-fixtures.test.mjs` | PASS | 2 tests; F1-F5 IDs, 320/768/1024/1440 and 200/400 matrix integrity |
| API boundary fixtures | `bash tests/e2e/run-tf07-api-fixtures.sh` | PASS | 3 files / 36 tests: TF-03 Fastify draft/publication/comment/proposal/comparison route boundary plus TF-04 feedback and safety services |
| Ownership formatting | `git diff --check -- tests/e2e workspace/tasks/TASK-20260810-016-tf07-browser-e2e` | PASS | task-owned paths only |

`run-tf07-api-fixtures.sh` deliberately invokes the installed local Vitest binary, not pnpm, so it neither installs packages nor attempts lockfile/module-directory reconciliation.

## Fixture coverage and honest boundary

| Flow | Fixture available | Executed composed browser/API flow |
|---|---|---|
| F1 Draft save/409 recovery/publish; keyboard, focus fallback, touch, live region | Playwright browser fixture + TF-03 route fixture | **NOT RUN** — no browser driver and no Web composition |
| F2 Post/Comment | Playwright browser fixture + TF-03 route fixture | **NOT RUN** — same gate |
| F3 Proposal | Playwright browser fixture + TF-03 route fixture | **NOT RUN** — same gate |
| F4 comparison keyboard tabs/text fallback | Playwright browser fixture + TF-03 comparison route fixture | **NOT RUN** — same gate |
| F5 feedback/safety | Playwright browser fixture + TF-04 service fixture | **NOT RUN** — no unified TF-04 HTTP registration or Web composition |
| 320/768/1024/1440 reflow | runner config and Playwright test cases | **NOT RUN** — requires compose gate |
| 200% / 400% browser zoom | runner config/manual matrix | **NOT RUN** — must be real browser zoom capture, not CSS/device-scale proxy |

No automated axe scan is claimed: the project has no installed axe package and the request intentionally asks for no additional dependency beyond the browser runner. Manual screen-reader and physical-touch evidence is also **NOT RUN**.
