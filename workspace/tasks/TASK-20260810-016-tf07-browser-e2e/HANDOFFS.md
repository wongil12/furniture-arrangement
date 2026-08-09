# Handoffs

## 2026-08-10: Root → Frontend Developer

- Status: Ready for implementation
- Inputs: TASK-014 approved UI and TF-03/04 API handoffs
- Changed artifacts: TASK-016 planning skeleton
- Verification: ownership excludes product source and manifest/lock
- Known constraints: browser runner dependency may require a request-only checkpoint
- Completion condition: executable F1~F5 and viewport/zoom/input/a11y evidence is ready for Reviewer
- Next action: audit tooling, execute what is available, record NOT RUN boundaries

## 2026-08-10: Frontend Developer → TF-09 / Web / API owners

- Status: Blocked — request gate
- Owner / next roles: Frontend Developer → TF-09 single writer (package/lock); Web and API owners (composed fixture lifecycle); then Frontend Developer → Reviewer
- Related requirements/decisions: TASK-002 `ACCESSIBILITY_SPEC.md` A11Y-01~06; TASK-014 approved handoff; DEC-012; TF-07 `artifacts/DEPENDENCY_REQUEST.md` and `TF07_EVIDENCE.md`
- Changed artifacts: `tests/e2e/tf07.browser.config.mjs`, `tf07-fixtures.test.mjs`, `run-tf07-api-fixtures.sh`, deferred `tf07-browser.fixture.spec.ts`, and TASK-016 evidence records only
- Verification: dependency-free fixture-contract test and local API boundary fixture runner were executed; results and counts are in `artifacts/TF07_EVIDENCE.md`. Browser/composed/AT/zoom evidence is explicitly NOT RUN.
- Known constraints: Chrome 151 exists but no Playwright/Puppeteer/WebDriver runner is installed. The Web app has no HTTP composition entry; API only exposes TF-03 route registration and TF-04 services/persistence composition, so one F1-F5 composed fixture cannot be assembled without excluded product-source ownership.
- Completion condition: TF-09 adds only the requested browser runner/lock artifact; Web/API owners provide a seedable composed lifecycle with the five listed environment variables; then execute browser cases, viewport captures, real 200/400% browser-zoom captures, and A11Y-01~06 evidence before Reviewer review.
- Next action: action `artifacts/DEPENDENCY_REQUEST.md`; do not mark browser evidence PASS before the command and manual captures run.
