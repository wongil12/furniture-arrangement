# TF-09 dependency and manifest checkpoint request

- Requester: Backend Developer / TF-02
- Date: 2026-08-09
- Status: Requested before dependency-consuming source verification
- Constraint: TF-02 does not edit any `package.json`, root script, `.npmrc`, or
  `pnpm-lock.yaml`; TF-09 remains the single writer.

## Exact dependencies

Versions were queried from the official npm registry on 2026-08-09. Node type
definitions intentionally follow the approved Node 24 runtime major rather than
the registry's newer default major.

| Workspace | Kind | Package | Exact version | Rationale |
|---|---|---|---:|---|
| `packages/contracts` | dependency | `@sinclair/typebox` | `0.34.52` | Browser/server runtime JSON Schema and safe DTO decoding from one schema source |
| `packages/contracts` | devDependency | `vitest` | `4.1.10` | Contract decoder, version and OpenAPI golden/diff tests |
| `packages/contracts` | devDependency | `esbuild` | `0.28.2` | Browser-entry bundle audit proving no server/DB/Node-only code is included |
| `packages/contracts` | devDependency | `@types/node` | `24.13.3` | Node 24 test/generation script typing |
| `packages/domain` | devDependency | `vitest` | `4.1.10` | Pure geometry/hash/text/state unit and golden tests |
| `packages/domain` | devDependency | `fast-check` | `4.9.0` | Deterministic property coverage with recorded seed/minimal counterexample |
| `packages/domain` | devDependency | `@types/node` | `24.13.3` | Node 24 SHA-256 fixture/golden tooling typing; browser entry remains builtin-free |
| `apps/api` | dependency | `pg` | `8.23.0` | PostgreSQL migration ledger, advisory lock and DB contract execution |
| `apps/api` | dependency | `kysely` | `0.29.4` | Approved typed query boundary; invariant-heavy DDL remains versioned SQL |
| `apps/api` | devDependency | `@types/pg` | `8.21.0` | Strict TypeScript typing for `pg` |
| `apps/api` | devDependency | `testcontainers` | `12.1.0` | PostgreSQL 18 migration/constraint/rollback integration evidence in Docker CI |
| `apps/api` | devDependency | `vitest` | `4.1.10` | DB contract and migration runner tests |
| `apps/api` | devDependency | `@types/node` | `24.13.3` | Node 24 DB tooling/test typing |

## Required manifest integration

`packages/domain` must expose only `./browser` and `./test` conditional
subpaths; `packages/contracts` must expose only `./browser`, `./server`, and
`./test`. Root imports must remain unavailable. Each subpath needs `types` and
ESM `import` targets under `dist/`. Browser targets must not export fixtures,
Node builtins, database, or server adapters.

TF-09 should replace the placeholder scripts for the two shared packages with
bounded `build`, `typecheck`, and `test` commands, plus:

- `packages/contracts`: `openapi:generate`, `openapi:check`, `bundle:audit`.
- `packages/domain`: deterministic unit/golden/property test entry.
- `apps/api`: a TF-02-scoped DB contract/migration test command without
  claiming TF-03/04 application tests complete.

## Checkpoint completion evidence requested from TF-09

1. Updated manifests and pnpm-generated lockfile with exact versions.
2. Frozen install and workspace discovery PASS.
3. Conditional-export resolution for browser/server/test and root-import
   rejection.
4. Affected shared-package build/typecheck plus API DB test compilation.
5. Manifest and lockfile hashes returned to this task before final TF-02
   consumer evidence is claimed.

No provider account, secret, retention value, API field, permission, or approved
contract change is requested.
