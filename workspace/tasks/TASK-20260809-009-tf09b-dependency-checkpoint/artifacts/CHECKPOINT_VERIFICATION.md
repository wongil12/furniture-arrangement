# TF-09-B dependency checkpoint verification

- Task: `TASK-20260809-009-tf09b-dependency-checkpoint`
- Owner: Backend Developer (manifest/lockfile checkpoint; DEC-013 temporary YAML policy single writer)
- Date: 2026-08-09
- Input: TASK-007 `artifacts/DEPENDENCY_REQUEST.md`
- Status: DEC-013 remediation complete; ready for Reviewer re-review

## Integrated request

The three affected manifests contain every requested package in its requested
workspace, dependency kind, and exact version. No unrequested runtime package
was added.

| Workspace | Production dependencies | Development dependencies |
|---|---|---|
| `packages/contracts` | `@sinclair/typebox@0.34.52` | `vitest@4.1.10`, `esbuild@0.28.2`, `@types/node@24.13.3` |
| `packages/domain` | none | `vitest@4.1.10`, `fast-check@4.9.0`, `@types/node@24.13.3` |
| `apps/api` | `pg@8.23.0`, `kysely@0.29.4` | `@types/pg@8.21.0`, `testcontainers@12.1.0`, `vitest@4.1.10`, `@types/node@24.13.3` |

The shared-package manifests expose no root export. Domain exposes only
`./browser` and `./test`; contracts exposes only `./browser`, `./server`, and
`./test`, each with ESM `import` and `types` targets under `dist/`. The shared
package placeholder scripts were replaced by real TypeScript/Vitest commands.
Contracts also declares OpenAPI generation/diff and browser bundle-audit
commands. API-wide TF-03/04 placeholders remain deliberately failing; only the
TF-02-scoped `test:db-contract` and `typecheck:db-contract` commands were added.
Thus this checkpoint does not claim absent TASK-007 source has built or passed.

## Verification results

| Check | Result | Evidence |
|---|---|---|
| manifest JSON parse | PASS | root + five workspace manifests parsed |
| request/manifest exact diff | PASS | `REQUEST_DIFF_OK`; all 13 requested rows matched workspace, kind and exact version |
| lockfile-only resolution | PASS | `CI=true pnpm install --lockfile-only`, 54.3s, pnpm 11.16.0 |
| lock importer exact diff | PASS | Ruby YAML assertion returned `LOCK_IMPORTERS_OK` for contracts/domain/API importers |
| fresh normal frozen install | PASS | separate workspace with no `node_modules`; `CI=true pnpm install --frozen-lockfile`, 225 packages reused, esbuild postinstall PASS, pnpm-reported 1.4s |
| normal frozen offline install | PASS | same fresh workspace after warm install; `CI=true pnpm install --frozen-lockfile --offline`, 231ms |
| build-script decision completeness | PASS | `pnpm ignored-builds`: automatically ignored `None`; explicitly ignored `protobufjs`, `ssh2`, `cpu-features` |
| workspace discovery | PASS | root plus five app/package workspaces, six total |
| dependency direction | PASS | existing Web→contracts/domain/ui and API→contracts/domain workspace edges preserved; domain has no runtime dependency and contracts runtime-depends only on TypeBox |
| esbuild payload availability | PASS | installed platform binary reports `0.28.2`; actual bundle audit belongs to resumed TASK-007 source verification |
| product/source boundary | PASS | no TASK-007 source/SQL, approved docs, `.npmrc`, provider settings or secrets changed; workspace config change is exactly the DEC-013 map |

## Build-script supply-chain policy — DEC-013 resolved

DEC-013 temporarily handed TASK-009 single-writer ownership of only the
`pnpm-workspace.yaml` `allowBuilds` map. The applied map is exact:

```yaml
allowBuilds:
  esbuild: true
  protobufjs: false
  ssh2: false
  cpu-features: false
```

- `esbuild@0.28.2` is the contracts direct dev dependency. Its postinstall ran
  successfully in the fresh normal install and the installed binary reports
  exactly `0.28.2`.
- `protobufjs@7.6.5` is reached through Testcontainers' Docker/gRPC tooling;
  its warning-only postinstall is not needed for a runtime artifact.
- `ssh2@1.17.0` is reached through Testcontainers/docker-modem SSH support;
  its optional native binding is not needed for the TF-02 local Docker path,
  which retains the Node crypto fallback.
- `cpu-features@0.0.10` is the optional native CPU detector under `ssh2` and is
  unnecessary when that native path is disabled.

No global `ignore-scripts`, duplicate policy key, wildcard approval, manifest,
lockfile, source, Turbo, CI or Compose change was introduced. `pnpm
ignored-builds` reports zero automatically undecided packages. After TASK-009
Reviewer approval/completion, ownership of this YAML returns to the
TASK-006/TF-01 foundation owner as required by DEC-013.

## Hash boundary

### Changed single-writer files

| File | Before | After |
|---|---|---|
| `apps/api/package.json` | `fb814154046c9d8314dfab15c7ab7e30f9661fd531f37eca80eefa1395674a32` | `63350aa5d650e9e923e635b9f0d6e28d28e2e51adc0f032b37bc87ca1953f07a` |
| `packages/contracts/package.json` | `110b2d6a2539aebcbde14ce81e889fb19b95d4e99665e02a10a7331045ff0bdf` | `1d5927bc4757a4474179c0d80065441101d52b851e668cd06113b5699ca2b2cb` |
| `packages/domain/package.json` | `9abeedf6e61a2d60f4eeb535872a446322a39f4e3e7dd64d728cc9a3d82a9e55` | `04fc1bfa2070fdebc94f8478e80ca6be1723661124035aefb30c10d232ea16c2` |
| `pnpm-lock.yaml` | `326a4b5cd2c2375b9705d56b7a8350311cd070c4662aeeefe646b741eabe19ef` | `926c24b8c2f3a0de26e060a1403b562628a37dbe4250a60bef6af8a494c31121` |

### Preserved files

| File | SHA-256 |
|---|---|
| root `package.json` | `6270d9a7f2bc555203e21878b76072e57ff2594943e50eaffaa34eac33a4b29d` |
| `apps/web/package.json` | `eeb77867fdc459d420bdd224d45482ee08894ce15ab6a60f5947fc742ec7b3b7` |
| `packages/ui/package.json` | `d0746a285bd0f1c4bed9889f89d1a1ea2d175ed1a80caecc2f7977dd99096b86` |
| `.npmrc` | `ecff0c5130b5153435c83ba3ab452d61ae3aa1b94e10090a8aafa89f353b8f3c` |

### DEC-013 remediation file

| File | Before remediation | After remediation |
|---|---|---|
| `pnpm-workspace.yaml` | `293b6121f742819de26e0252e96b20f21aa38eaaea7a90b587f764bf055ba3b5` | `f115eaaa16cb401936d44ad15c169e9373bb9494438f8d04602dbf33d2fb7007` |

## Consumer handoff

After Reviewer approval, TASK-007 may resume source/SQL implementation and run
the real shared package build/typecheck/test, OpenAPI diff, browser bundle audit
and API DB-contract compilation. Undefined `PUB-*`/`TX-*` remain outside this
checkpoint and return through TF-10 as already planned.
