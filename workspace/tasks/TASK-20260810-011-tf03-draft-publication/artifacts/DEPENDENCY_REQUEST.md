# TF-03 dependency and script request to TASK-013

- From: TASK-20260810-011 / Backend Developer
- To: TASK-20260810-013 / Backend single writer
- Status: Exact request — dependency checkpoint required
- Affected workspace: `apps/api`

## Runtime dependencies

| Package | Exact version | Placement | Rationale |
|---|---:|---|---|
| `fastify` | `5.11.3` | `apps/api` dependencies | Approved `TECHNICAL_FOUNDATION.md` requires Fastify route registration and injection-level API verification. TF-03 currently has dependency-independent services/SQL but cannot truthfully complete the Fastify route/API boundary without this runtime. |
| `@fastify/type-provider-typebox` | `5.2.0` | `apps/api` dependencies | Connects Fastify 5 routes to the approved TypeBox contract source. Its declared peer range `@sinclair/typebox >=0.26 <=0.34` includes the existing exact `0.34.52`. Version 6.1.0 was deliberately not requested because it peers on the different `typebox` 1.x package. |

No other dependency or devDependency is requested by TF-03. Existing `pg`,
`kysely`, `vitest`, TypeScript and shared workspace packages are sufficient.

## Package scripts

Add these exact `apps/api/package.json` scripts without changing their commands:

```json
{
  "typecheck:tf03": "tsc --project src/modules/drafts/tsconfig.tf03-test.json --noEmit",
  "test:tf03": "vitest run src/modules/drafts src/modules/posts src/modules/proposals src/modules/comparison"
}
```

TASK-013 should coordinate the existing placeholder `build`, `lint`, `test`,
and `typecheck` scripts with the TASK-012 request rather than letting TF-03
replace them independently. TF-03 requests no `pnpm-workspace.yaml`, Turbo,
CI, compose, source, contract, domain, migration, or docs change.

## Verification requested back

1. Manifest/lock diff contains only collected exact requests.
2. Normal frozen and normal offline frozen install results are recorded.
3. Workspace discovery remains six projects and DEC-013 `allowBuilds` is unchanged.
4. `typecheck:tf03` and `test:tf03` run successfully through the installed
   package scripts.
5. Handoff returns exact Fastify/type-provider versions so TASK-011 can add and
   verify Fastify route registration/injection tests.

## Pre-check evidence

- Registry metadata checked 2026-08-10: `fastify` latest exact `5.11.3`;
  `@fastify/type-provider-typebox@5` exact `5.2.0`, peer
  `@sinclair/typebox >=0.26 <=0.34`.
- No manifest or lockfile was changed by TASK-011.

