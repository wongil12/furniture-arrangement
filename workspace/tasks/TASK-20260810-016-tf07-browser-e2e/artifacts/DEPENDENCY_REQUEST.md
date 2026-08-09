# TF-07 dependency and composition request

- Status: Requested only — do not install from TASK-016.
- Owner to action: TF-09 single-writer checkpoint for the package/lockfile; Web and API owners for runtime composition.

## Exact package request

Add the pinned dev dependency below at the TF-09 checkpoint, regenerate the lockfile with the approved Node 24/pnpm 11.16.0 toolchain, and install its matching Chromium browser artifact in the CI/browser cache:

```json
"@playwright/test": "1.57.0"
```

No other package is requested. `tests/e2e/tf07-browser.fixture.spec.ts` is the consumer fixture and must be the first command exercised after the checkpoint.

## Required composed fixture, not a TASK-016 source change

The runner also needs an owner-provided, seedable HTTP lifecycle that starts both the Web shell and the API with stable fixture IDs. It must expose these environment variables without inventing contracts:

```text
TF07_WEB_ORIGIN
TF07_API_ORIGIN
TF07_DRAFT_ID
TF07_POST_ID
TF07_PROPOSAL_ID
```

The current Web package exports route/foundation functions and TF-06 component mount functions only; it has no app HTTP entry. The current API has TF-03 route registration but no unified TF-03/TF-04 HTTP composition. TASK-016 cannot add either excluded product source boundary.

## Proposed command after approval

```sh
pnpm exec playwright test tests/e2e/tf07-browser.fixture.spec.ts
```

It must be run with the composed fixture variables above. Browser/AT screenshots, actual 200%/400% browser-zoom results, and F1-F5 composed pass/fail remain **NOT RUN** until then.
