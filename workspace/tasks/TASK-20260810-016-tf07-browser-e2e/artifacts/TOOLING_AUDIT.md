# TF-07 tooling audit

- Date: 2026-08-10
- Owner: Frontend Developer
- Result: browser/API **fixture boundary partly executable; composed browser E2E NOT RUN**.

| Capability | Audit command/result | TF-07 consequence |
|---|---|---|
| Node | Codex runtime `v24.14.0` | available for dependency-free fixture-contract validation |
| Chrome | `/Applications/Google Chrome.app/... --version` → `Google Chrome 151.0.7922.108` | binary exists, but it has no installed WebDriver/CDP test driver or project runner configuration |
| Playwright | no `node_modules/playwright` or `node_modules/@playwright`; no executable | missing; request recorded in `DEPENDENCY_REQUEST.md` |
| Puppeteer/WebdriverIO/jsdom | absent | no alternate DOM/browser runner exists |
| Browser configuration | no Playwright/Vite/Webdriver config in the repository | `tests/e2e/tf07.browser.config.mjs` and deferred Playwright fixture are now owned TF-07 artifacts |
| Web composition | `apps/web` exports route/foundation and TF-06 mount functions but has no HTTP entry/server | cannot navigate an actual composed app |
| API composition | TF-03 exposes `registerTf03Routes`; TF-04 exposes service/persistence composition only, not an HTTP app registration | API boundary runner can execute; unified F1-F5 HTTP fixture cannot |

The audit intentionally did not invoke `pnpm install` or change any manifest/lockfile. A filtered `pnpm` invocation attempted an out-of-scope non-interactive modules-directory purge and aborted before installation; it is not a test result.
