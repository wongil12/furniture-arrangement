# TF-09-A verification

- Task: `TASK-20260807-005-workspace-bootstrap`
- Owner: Backend Developer, manifest/lockfile single writer
- Date: 2026-08-09
- Status: Technical verification complete; DEC-011/user approval pending

## 1. Pinned bootstrap baseline

| Item | Exact version | Basis |
|---|---:|---|
| Node.js engine | `>=24.0.0 <25.0.0` | Approved Node 24 LTS line; patch pin remains a TF-01 runtime/image responsibility |
| Verification runtime | `24.14.0` | Node 24 LTS runtime embedded in the provided pnpm executable |
| pnpm | `11.16.0` | Exact local bootstrap package-manager version; pinned in `packageManager` and `engines.pnpm` |
| Turborepo | `2.10.7` | Approved build orchestrator; exact root development dependency |
| TypeScript | `7.0.2` | Approved strict TypeScript toolchain; exact root development dependency |

References:

- Node v24 archive: <https://nodejs.org/en/download/archive/v24>
- pnpm workspace requirement: <https://pnpm.io/workspaces>
- pnpm package release: <https://www.npmjs.com/package/pnpm/v/11.16.0>
- Turborepo package release: <https://www.npmjs.com/package/turbo/v/2.10.7>
- TypeScript package release: <https://www.npmjs.com/package/typescript/v/7.0.2>

### 1.1 Approval scope

DEC-011 Proposed separates this exact bootstrap supply-chain baseline from the earlier Node 24 LTS direction. Approval covers only Node engine `>=24 <25`, pnpm `11.16.0`, Turbo `2.10.7`, TypeScript `7.0.2`, the resulting TF-09-A manifests/lockfile, and DEC-010 YAML handoff. It does not approve a Node image digest, TF-01 CI/compose, product/API/domain code, provider account, or secret. Any pin/lockfile regeneration returns to DEC/Reviewer/user approval.

## 2. Manifest boundary

Created manifests:

- root `package.json`
- `apps/web/package.json`
- `apps/api/package.json`
- `packages/contracts/package.json`
- `packages/domain/package.json`
- `packages/ui/package.json`
- root `.npmrc`
- minimal root `pnpm-workspace.yaml`

pnpm 11 reads authentication/registry configuration from `.npmrc` and project settings from `pnpm-workspace.yaml`. The committed `.npmrc` therefore contains no ineffective resolution flags, registry override, token, or credential; it documents the secret boundary only.

All app/package workspaces are private `0.0.0` bootstrap units. Internal dependencies use `workspace:*` only:

```text
apps/web -> packages/ui, packages/contracts, packages/domain
apps/api -> packages/contracts, packages/domain
packages/ui -> none at this checkpoint
packages/contracts -> none at this checkpoint
packages/domain -> none
```

No app depends on another app. Shared packages do not depend on Web, API, database, provider, or framework packages. TypeBox and other product dependencies remain deferred to the TF-02 dependency-request checkpoint.

Each workspace exposes conventional `build`, `lint`, `test`, and `typecheck` placeholders that fail with `NOT_IMPLEMENTED`. This prevents an empty bootstrap package from being reported as a successful product build or test. Root scripts delegate those names to Turbo once TF-01 supplies orchestration configuration.

## 3. Verification results

| Check | Result | Evidence |
|---|---|---|
| package JSON parse | PASS | Six manifests parsed with Node; `JSON_OK 6` |
| package name uniqueness | PASS | Five distinct `@furniture-arrangement/*` workspace names |
| dependency target existence | PASS | All five internal edges resolve to a declared local package; unresolved targets `[]` |
| dependency direction | PASS | Only the approved Web/API-to-shared edges are present; no cycles or reverse edges |
| product build/test boundary | PASS | Node 24.14.0 directly executed the Web build placeholder and exited non-zero with `NOT_IMPLEMENTED` |
| recursive workspace discovery | PASS | `pnpm --recursive --depth -1 list --json` discovered root plus five app/package workspaces |
| clean install | PASS | Registry-enabled `pnpm install --frozen-lockfile` completed in 0.903s after genuine lockfile generation |
| lockfile generation | PASS | `pnpm install --lockfile-only` completed in 1.2s; SHA-256 `326a4b5cd2c2375b9705d56b7a8350311cd070c4662aeeefe646b741eabe19ef` |
| frozen offline install | PASS | Coordinator run completed in 0.179s; Backend re-run completed in 187ms with `Already up to date` and unchanged lockfile hash |

### 3.1 Discovered workspace units

1. `furniture-arrangement` (root)
2. `@furniture-arrangement/api`
3. `@furniture-arrangement/web`
4. `@furniture-arrangement/contracts`
5. `@furniture-arrangement/domain`
6. `@furniture-arrangement/ui`

### 3.2 File hashes

| File | SHA-256 |
|---|---|
| `package.json` | `6270d9a7f2bc555203e21878b76072e57ff2594943e50eaffaa34eac33a4b29d` |
| `apps/web/package.json` | `eeb77867fdc459d420bdd224d45482ee08894ce15ab6a60f5947fc742ec7b3b7` |
| `apps/api/package.json` | `fb814154046c9d8314dfab15c7ab7e30f9661fd531f37eca80eefa1395674a32` |
| `packages/contracts/package.json` | `110b2d6a2539aebcbde14ce81e889fb19b95d4e99665e02a10a7331045ff0bdf` |
| `packages/domain/package.json` | `9abeedf6e61a2d60f4eeb535872a446322a39f4e3e7dd64d728cc9a3d82a9e55` |
| `packages/ui/package.json` | `d0746a285bd0f1c4bed9889f89d1a1ea2d175ed1a80caecc2f7977dd99096b86` |
| `.npmrc` | `ecff0c5130b5153435c83ba3ab452d61ae3aa1b94e10090a8aafa89f353b8f3c` |
| `pnpm-workspace.yaml` | `08d75840c97ab0e72d1d9b5b84a17e47a2e06cb159a5fbec5ee0a6a56682dad7` |
| `pnpm-lock.yaml` | `326a4b5cd2c2375b9705d56b7a8350311cd070c4662aeeefe646b741eabe19ef` |

The exact `pnpm-workspace.yaml` content handed to TF-01 is:

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

## 4. DEC-010 ownership resolution

Reviewer approved DEC-010 with Blocker 0 / Major 0 / Minor 0. TASK-005 therefore created and verified the minimal discovery YAML as the single writer. TASK-006 may expand the same file only after TASK-005 completion handoff and must preserve both globs. If an expansion affects dependency resolution or the lockfile, it returns to a TF-09 checkpoint instead of editing `pnpm-lock.yaml` directly.

## 5. Initial network blocking evidence (resolved)

Commands were bounded and not repeated after the coordinator stopped long approval waits:

| Command | Result |
|---|---|
| `pnpm install --lockfile-only --offline` | Immediate `ERR_PNPM_NO_OFFLINE_META`: Turbo 2.10.7 metadata absent from the pnpm package mirror |
| `pnpm install --lockfile-only` in sandbox | `ENOTFOUND registry.npmjs.org` for Turbo 2.10.7 and TypeScript 7.0.2; no lockfile written |
| escalated `pnpm install --lockfile-only` | Approval wait was externally stopped; no package or lockfile result |

The above failures were retained as execution history. Registry permission was subsequently approved on 2026-08-09 and the missing evidence completed successfully.

## 6. Final install verification

| Command | Result |
|---|---|
| `pnpm install --lockfile-only` | PASS, 1.2s; generated genuine workspace lockfile |
| `pnpm install --frozen-lockfile` | PASS, 0.903s |
| `pnpm install --frozen-lockfile --offline` | PASS, 0.179s in coordinator run |
| Backend re-run: `pnpm install --frozen-lockfile --offline` | PASS, 187ms, `Already up to date` |
| `pnpm -r list --depth -1` | PASS, root plus five app/package workspaces |
| six-manifest JSON parse | PASS, `JSON_OK 6` |

Final-result audit:

- `pnpm-lock.yaml`: present, genuine pnpm-generated lockfile
- root `node_modules`: present and preserved
- lockfile SHA-256 before/after Backend frozen offline re-run: `326a4b5cd2c2375b9705d56b7a8350311cd070c4662aeeefe646b741eabe19ef`
- workspace discovery: six units with no missing internal dependency target
- secrets/provider configuration: none added

All TF-09-A acceptance evidence is complete. TASK-005 can move to `agent_review`; TASK-006 may start only after Reviewer accepts this completion handoff and assumes the `pnpm-workspace.yaml` boundary described in DEC-010.
