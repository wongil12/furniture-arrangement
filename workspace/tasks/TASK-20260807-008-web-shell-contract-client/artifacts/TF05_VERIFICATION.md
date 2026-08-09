# TF-05 verification

- Task: `TASK-20260807-008-web-shell-contract-client`
- Owner: Frontend Developer
- Date: 2026-08-10
- Status: Implementation complete; ready for Reviewer

## Outcome

TF-05 now provides a framework-neutral Web foundation that TF-06 can compose into visual screens:

- same-origin `/api/v1` typed browser client using the approved `@furniture-arrangement/contracts/browser` runtime decoder;
- fixed safe UI/recovery mapping for malformed/unsupported responses and 401/403/404/409/422/429/503;
- requestId-only safe observability without URL IDs, payloads, tokens, or server failure details;
- session-bound CSRF header support, safe same-origin `returnTo`, session-expiry input preservation, and a bounded one-time cross-navigation auth recovery store/reducer;
- immutable user-intent payload snapshots and Idempotency-Key reuse for network retries;
- route/shell state for approved Draft/Post/Proposal/Comparison paths and a mock transport/test harness.

No manifest, lockfile, shared contract/domain source, API/DB/provider code, final UI token/layout, screenshot, or Figma file was changed.

## Changed source

| Area | Files | Responsibility |
|---|---|---|
| app shell | `apps/web/src/app/{foundation,index,routes,shell-state}.ts` | nonvisual composition, route matching, loading/ready/recoverable/access-unavailable state |
| API client | `apps/web/src/lib/api/{client,errors,idempotency,index,types}.ts` | runtime decode, safe error/recovery, CSRF, observations, idempotent intent snapshots |
| auth | `apps/web/src/features/auth/{index,recovery-store,return-to,state}.ts` | allowlisted return/action, opaque login handle, sessionStorage TTL/size/runtime boundary, authenticated one-time recovery state |
| harness | `apps/web/src/lib/api/testing/{mock-fetch,verification}.ts` | queued synthetic transport and executable TF-05 acceptance checks |

## Acceptance evidence

| Requirement | Result | Evidence |
|---|---|---|
| TASK-007/TASK-002 inputs | PASS | TASK-007 `done`, browser exports and TF-02 verification consumed; TASK-002 `done`, 12 Figma core frames and approved UX/A11Y handoff confirmed |
| malformed/unknown DTO | PASS | safe-integer failure → `malformed_response`; v2 geometry → `unsupported_geometry`; header/meta/error requestId extraction; body-free observation |
| 401/403/404/409/422/429/503 | PASS | executable matrix checks fixed kind/action/input-preservation; 404 always uses `찾을 수 없거나 접근할 수 없습니다.`; 429 parses `Retry-After` |
| auth/CSRF/returnTo | PASS | unsafe request blocks before transport without CSRF; injected token/header and same-origin credentials verified; CSRF cookie parser verified; external/protocol-relative return rejected; login URL carries only safe returnTo and opaque handle |
| input preservation | PASS | session-expiry recovery takes a frozen route/action/input snapshot through failure and same-window navigation; successful callback consumes it into `recovery_ready`, then `RECOVERY_CONSUMED` clears it |
| recovery security/lifecycle | PASS | 10-minute TTL, 256 KiB ceiling, runtime record/action/route validation, remove-before-parse, replay/expiry/corruption/unknown action/oversize rejection, other-tab and fresh-session isolation |
| hostile JSON/prototype boundary | PASS | own `__proto__`, `constructor`, `prototype`, nested/array and getter-like keys return typed `invalid`; abnormal live prototype/accessors fail closed; safe null-prototype and normal objects restore as recursive frozen null-prototype clones; uncaught 0 and one-time removal verified |
| idempotency lifecycle | PASS | source mutation does not change frozen intent payload; retry reuses exact key and serialized body; new intent receives new key; operation mismatch is rejected by client |
| route/shell recovery | PASS | nested public comparison route, protected Draft/layout routes, unknown route, merged 404 shell state verified |
| root strict profile | PASS | all 15 TF-05 source/harness files compile with every root strict flag including `exactOptionalPropertyTypes` and `skipLibCheck:false`; initial 23 optional-property diagnostics resolved |
| browser boundary | PASS | three production entries (`app`, `features/auth`, `lib/api`) with splitting: 262 inputs, 284,694 bytes; no `apps/api`, contracts server/test, domain test, pg/Kysely/Fastify/Redis input |

The executable harness reports:

```text
{"suite":"TF-05 browser contract/auth recovery","assertions":76,"status":"PASS"}
```

## Commands and results

The Node runtime used for the final run was the pinned major-compatible `v24.14.0` runtime available in the environment.

| Check | Result |
|---|---|
| root-profile TypeScript 7 no-emit over all 15 TF-05 source/harness files | PASS — 0 diagnostics |
| esbuild 0.28.2 three-entry split browser bundle | PASS — 262 inputs, 284,694 bytes |
| bundled Node verification harness | PASS — 76 assertions, uncaught corruption errors 0 |
| browser metafile forbidden-import audit | PASS — all three production entries covered |
| contracts Vitest regression | PASS — 5/5 |
| domain Vitest regression | PASS — 23/23 |
| approved contracts browser bundle audit | PASS — 249 inputs, 256,357 bytes |

Exact root-profile no-emit command:

```sh
/Users/kim-wongil/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node node_modules/typescript/bin/tsc --ignoreConfig --noEmit --target ES2024 --lib ES2024,DOM,DOM.Iterable --module NodeNext --moduleResolution NodeNext --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --useUnknownInCatchVariables --verbatimModuleSyntax --isolatedModules --skipLibCheck false --forceConsistentCasingInFileNames apps/web/src/app/foundation.ts apps/web/src/app/index.ts apps/web/src/app/routes.ts apps/web/src/app/shell-state.ts apps/web/src/features/auth/index.ts apps/web/src/features/auth/recovery-store.ts apps/web/src/features/auth/return-to.ts apps/web/src/features/auth/state.ts apps/web/src/lib/api/client.ts apps/web/src/lib/api/errors.ts apps/web/src/lib/api/idempotency.ts apps/web/src/lib/api/index.ts apps/web/src/lib/api/types.ts apps/web/src/lib/api/testing/mock-fetch.ts apps/web/src/lib/api/testing/verification.ts
```

The command uses the root `tsconfig.json` TypeScript safety options verbatim. The Web entries add only the required browser libraries (`DOM`, `DOM.Iterable`) and enumerate owned files because TF-09 still owns the unimplemented Web package script/manifest integration.

`apps/web/package.json` scripts remain the TF-09-owned `NOT_IMPLEMENTED` placeholders, so this task did not alter or claim package-script integration. Direct pinned-runtime TypeScript, bundle, and executable harness commands provide the bounded TF-05 evidence. The approved implementation map schedules manifest/script reconciliation at the TF-09 serial checkpoint after TF-05/06.

## Immutable boundary evidence

| File | SHA-256 at handoff |
|---|---|
| root `package.json` | `6270d9a7f2bc555203e21878b76072e57ff2594943e50eaffaa34eac33a4b29d` |
| `apps/web/package.json` | `eeb77867fdc459d420bdd224d45482ee08894ce15ab6a60f5947fc742ec7b3b7` |
| `pnpm-lock.yaml` | `926c24b8c2f3a0de26e060a1403b562628a37dbe4250a60bef6af8a494c31121` |
| contracts browser schema source | `c184143ec8ea703f5781d9d3cc5ab51af7730ab7b664d256f2560375835d2b11` |
| domain Geometry v1 source | `559500f8f54da4121bef04f7fce2cd7a9840fdc597b9db51a56558d5f5672b59` |

The lock hash matches the approved TASK-007 handoff.

## Known constraints and downstream handoff

- This is a nonvisual foundation. React/Vite screen composition, final tokens/layout, SVG editor, public/safety screens, component accessibility, screenshots, and browser E2E remain TF-06/07 scope.
- No live API exists in this task scope; the client is verified against strict synthetic responses and the approved runtime decoder. TF-03/04 must provide endpoint integration evidence before TF-06 completion.
- `IdempotencyIntentManager` keeps the retry payload in memory by design and never exposes it to observations. TF-06 must keep intent objects out of logs/analytics and create a new intent only for a new user action.
- TF-06 should construct one `WebFoundation` per application session, use `cookieCsrfTokenProvider`, convert 401 failures into `createRecoveryContext`, then call `AuthRecoveryStore.persist`. It must navigate only after persistence succeeds, use the returned opaque handle with `loginHref`, consume it once after the authenticated callback, and dispatch `RECOVERY_CONSUMED` immediately after restoring route/action/input.
- `AuthRecoveryStore` intentionally uses same-window `sessionStorage`, not cross-tab/local persistent storage. Records expire after 10 minutes and are capped at 256 KiB. unavailable/expired/corrupt/oversized results fail closed; TF-06 must explain that automatic recovery was unavailable and retain any still-live in-page state.
- No dependency request is needed for this implementation. Manifest script integration remains a TF-09 single-writer checkpoint.
