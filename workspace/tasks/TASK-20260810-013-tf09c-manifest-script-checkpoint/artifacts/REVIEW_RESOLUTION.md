# TF09C-MAJ-01 review resolution

Date: 2026-08-10  
Owner: Backend Developer  
Finding: `TF09C-MAJ-01`  
Status: Ready for Reviewer re-review

## Finding

The standard `apps/api` build invoked only the TF-04 leaf. It exited zero while
emitting no TF-03 drafts/posts/proposals/comparison production output, so the
submitted aggregate-build claim was not true.

## Minimal correction

Only `apps/api/package.json` changed:

- `build:tf03` compiles the 19 current TF-03 production source files with the
  repository strict TypeScript options into `.tf03-dist`.
- `build` now performs cross-platform output cleanup, `build:tf03`, the existing
  exact `build:tf04`, and `verify:build:coverage` in order.
- `verify:build:coverage` recursively derives the current non-test production
  source set for TF-03 and TF-04, compares it exactly with emitted JavaScript,
  requires `.js`, `.js.map`, and `.d.ts` for every source, and rejects any test
  artifact. An added source omitted from the explicit TF-03 compiler list or a
  missing/stale output therefore fails the standard build.

No source, tsconfig, dependency, lock importer, workspace policy, CI, migration,
contract/domain package, Web manifest, docs, or Figma file changed in this
resolution.

## Reproduction evidence

Isolated copy: `/private/tmp/furniture-tf09c-maj01-20260810`, excluding `.git`,
`node_modules`, caches, and all prior build output.

| Check | Result |
|---|---|
| normal frozen install | PASS — 274 reused, 0 downloaded, 1 s |
| offline frozen install | PASS — 152 ms |
| workspace discovery | PASS — exactly 6 projects |
| contracts/domain prerequisite builds | PASS |
| API aggregate build | PASS |
| TF-03 build coverage | PASS — 19 sources, 57 artifacts |
| TF-04 build coverage | PASS — 26 sources, 78 artifacts |
| test output exclusion | PASS — 0 emitted test artifacts |
| missing-output negative | PASS — removed `.tf03-dist/drafts/command.js`; verifier exited 1 with exact source/output mismatch |
| rebuild after negative | PASS — aggregate recreated output and both coverage suites passed |
| API aggregate typecheck | PASS — 0 diagnostics |
| API aggregate tests | PASS — DB 2 files/9, TF-03 5 files/25, TF-04 5 files/47; total 12 files/81 tests |

The first sandboxed clean normal install encountered registry DNS `ENOTFOUND`;
the same frozen command succeeded with approved network access. The subsequent
offline frozen install passed.

## Lock and scope evidence

- `pnpm-lock.yaml` SHA-256 remains
  `45921ddf25f5114f99a06eb91615b1265bcf3e337c57953cd335a0f612c5bd09`.
- `pnpm-lock.yaml` has no remediation diff, so the API importer and dependency
  graph did not drift.
- `pnpm-workspace.yaml` SHA-256 remains
  `f115eaaa16cb401936d44ad15c169e9373bb9494438f8d04602dbf33d2fb7007`.
- Corrected `apps/api/package.json` SHA-256 is
  `5528153b46a3ca5686c7eecdfc75b39895a86733bd6b0262c49531fd5432e8f5`.

## Completion condition

Reviewer confirms the standard clean API build emits and automatically verifies
both TF-03 and TF-04 production consumers, with Blocker 0 / Major 0. TASK-011
dependency-consuming completion and TASK-014 remain gated until that verdict.
