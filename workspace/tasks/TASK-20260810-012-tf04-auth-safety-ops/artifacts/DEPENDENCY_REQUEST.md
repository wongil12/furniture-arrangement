# TF-09-C dependency and script request

- Source task: `TASK-20260810-012-tf04-auth-safety-ops`
- Consumer/sole writer: `TASK-20260810-013-tf09c-manifest-script-checkpoint`
- Status: Ready for serial checkpoint

## Dependency request

No new package dependency is requested. TF-04 uses Node 24 built-ins (`node:crypto`,
`node:net`, `node:fs`) and the already approved TypeScript/Vitest toolchain. It
does not import Fastify or another unapproved runtime package and does not rely on
an indirect workspace dependency.

## Exact `apps/api/package.json` script request

TASK-013 should integrate only these TF-04 leaf scripts, preserving TASK-011's
independent request and choosing aggregate `build`/`test`/`typecheck` composition
in its single-writer checkpoint:

```json
{
  "build:tf04": "tsc --project src/ops/tsconfig.build.tf04.json",
  "test:tf04": "vitest run src/auth src/feedback src/safety src/ops",
  "typecheck:tf04": "tsc --project src/ops/tsconfig.tf04.json --noEmit"
}
```

No manifest, lockfile, `.npmrc`, package script or `pnpm-workspace.yaml` was
changed by TASK-012. TASK-013 must verify normal frozen/offline install,
workspace discovery, these consumer scripts and the merged API aggregate scripts.
