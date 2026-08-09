# TF-01 verification

- Task: `TASK-20260807-006-workspace-ci-scaffold`
- Owner: Backend Developer
- Date: 2026-08-09
- Status: Implementation complete; ready for Reviewer

## Inputs and ownership

TASK-005 handed off a minimal `pnpm-workspace.yaml` containing `apps/*` and
`packages/*`, six-workspace discovery, frozen/offline install evidence, and
lockfile SHA-256
`326a4b5cd2c2375b9705d56b7a8350311cd070c4662aeeefe646b741eabe19ef`.
TF-01 preserved both globs and added only `engineStrict` and
`strictPeerDependencies`. No manifest, `.npmrc`, lockfile, product source,
migration, provider account, or secret was changed.

An attempted `autoInstallPeers: false` expansion was rejected during validation
because the existing lockfile records `autoInstallPeers: true`. It was removed
without changing the lockfile; the dependency tree was restored with a frozen
install and the final lockfile hash remained identical.

## Implemented baseline

- `turbo.json`: dependency-aware build/lint/typecheck/test task graph.
- `tsconfig.json`: strict NodeNext baseline; the root smoke target is the root
  JSON manifest until TF-02+ package configs extend the shared options.
- `infra/compose/compose.yml`: digest-pinned PostgreSQL 18 and Redis 8 health
  checks, loopback-only published ports, and a persistent PostgreSQL volume.
- `infra/compose/.env.example`: non-sensitive local defaults only.
- `infra/compose/nginx/default.conf`: `/api`, `/api/*`, the reserved
  `/auth/oidc/callback`, `/assets/*`, and static extensions bypass SPA fallback.
- `.github/workflows/ci-foundation.yml`: exact Node image, frozen install,
  root config and Turbo graph parsing, weekly pin/EOL gates, official browser
  source drift detection, bounded Compose health, digest-pinned Nginx syntax
  validation, and an aggregate `TF-01 required gate`.
- `.github/workflows/ci-foundation-browser-drift.sh`: official Chrome/Edge/
  Firefox/Safari full release-history/channel JSON fetch and independently
  derived current/previous assertion. Chrome, Edge, and Firefox require the two
  newest distinct stable majors to be descending and adjacent; Safari requires
  adjacent releases within the documented Version 26 line. Malformed, empty,
  duplicate, non-adjacent, or pin-mismatched data fails closed. Each request is
  bounded to 20 seconds and the CI step is bounded to 90 seconds.

The Nginx callback location is a transport reservation only; it does not add or
change an approved application API endpoint. The API contract remains under
`/api/v1`, already covered by the `/api/*` non-fallback rule.

## Verification results

| Check | Result | Evidence |
|---|---|---|
| frozen offline install | PASS | final R2 re-run `CI=true pnpm install --frozen-lockfile --offline`, 216 ms, already up to date |
| workspace discovery | PASS | root plus five app/package workspaces |
| root strict TypeScript config | PASS | `CI=true pnpm exec tsc --project tsconfig.json --noEmit` |
| Turbo lint/typecheck graph | PASS | `CI=true pnpm exec turbo run lint typecheck --dry`; 5 packages and 10 tasks parsed without running bootstrap placeholders |
| JSON parse | PASS | `turbo.json`, `tsconfig.json` |
| YAML parse | PASS | workspace, Compose and GitHub Actions workflow |
| SPA boundary static assertions | PASS | authoritative API/OIDC locations, asset 404 rules, and final-only SPA fallback present |
| official browser source drift | PASS | final R2 full-history run completed in 1.92s under a 90-second local alarm plus per-request 20-second bounds; independently derived Chrome `151.0.7922.109`/`150.0.7871.189`, Edge `151.0.4129.72`/`150.0.4078.110`, Firefox `153.0.3`/`152.0.6`, Safari `26.6`/`26.5` |
| browser pair regression fixtures | PASS | built-in negative fixtures reject next-major arrival with stale pins, reversed pins, previous mismatch, duplicate source pair, and malformed/empty source value before live fetch |
| CI required-check graph | PASS (configuration) | `TF-01 required gate` requires workspace config, browser drift and dynamic local-services jobs to all return `success` |
| Docker timeout/finally contract | PASS (configuration) | 15-minute job; checkout bounded to 2 minutes; config 30s, each image pull 90s, Nginx 90s, Compose up 90s/health wait 75s, always-run ps 30s and down 60s/stop 30s; detailed worst-case slack below |
| manifest and `.npmrc` hashes | PASS | all eight TASK-005 immutable inputs match its handoff hashes |
| lockfile immutability | PASS | final SHA-256 remains `326a4b5cd2c2375b9705d56b7a8350311cd070c4662aeeefe646b741eabe19ef` |
| local container dynamic health/Nginx | NOT RUN | current host has no `docker`, PostgreSQL, Redis, or Nginx binaries; no local PASS or CI run ID is claimed |

Docker absence does not masquerade as a health pass. At this scaffold stage the
reviewable result is the required-check configuration: the bounded
`local-services-required` job performs exact image pulls, Compose parsing,
digest-pinned `nginx -t`, `up -d --wait`, healthy `ps`, and always-run cleanup.
The terminal `TF-01 required gate` fails unless that dynamic job, browser source
drift, and workspace configuration all pass. Repository branch protection must
require `CI Foundation / TF-01 required gate`; its actual dynamic PASS is a CI
merge/downstream gate, not evidence manufactured on this Docker-less host.

## Docker timeout and cleanup budget

The `local-services-required` job cap is 15 minutes = **900 seconds**. Checkout
has its own 2-minute = **120-second** step cap. The seven GNU `timeout` command
bounds total **480 seconds**: config 30 + Compose pull 90 + Nginx pull 90 +
Nginx syntax 90 + Compose up 90 + status 30 + cleanup 60. Their seven
`--kill-after=10s` grace periods add at most **70 seconds**. Reserving a further
**60 seconds** for runner and step-transition overhead yields a conservative
budget of 120 + 480 + 70 + 60 = **730 seconds**, leaving **170 seconds** of
job-level slack.

Before the always-run diagnostics and cleanup path, checkout plus the five
setup commands, their kill grace, and the 60-second overhead reserve consume at
most 120 + (30 + 90 + 90 + 90 + 90) + 50 + 60 = **620 seconds**. Thus at least
**280 seconds** remain for the final path. After the status command's 30-second
bound and 10-second kill grace, cleanup starts with at least **240 seconds**
remaining. Cleanup itself needs at most 60 + 10 = **70 seconds**, retaining the
same **170-second** final slack. `always()` supplies failure-path eligibility;
these nested bounds and the outer arithmetic supply time for it to execute.

## Final file hashes

| File | SHA-256 |
|---|---|
| `pnpm-workspace.yaml` | `293b6121f742819de26e0252e96b20f21aa38eaaea7a90b587f764bf055ba3b5` |
| `turbo.json` | `5b3faed9afca07b1cb2d57e885e5945f89eaa5102910eb95a2b773d6f14a83f0` |
| `tsconfig.json` | `7fc2a0462e7181dcb3ae8ae044a0b9781f2d2e91a3a67972c384c152d93a61d9` |
| `infra/compose/.env.example` | `c8ac12a0529f422e024ad0699139dd9875d966fa2eb3ddd4526d22920e31bb56` |
| `infra/compose/README.md` | `2d031edc5b8474c93a5f7d2507c4790ef5f3401389a2e778e4d405174d127aca` |
| `infra/compose/compose.yml` | `deeeb48d0dd21b1cdfa68dbad56830dc04835567292c30410f1e5502bdbddf6b` |
| `infra/compose/nginx/default.conf` | `55833c10e740d73551664b6ef4966d7ca27ace777a6986c3933c526cc8d19f66` |
| `.github/workflows/ci-foundation.yml` | `159b84237cf19d3ec6477b82613194b48bc7bed71c72bd383dcc13c6f5e9f749` |
| `.github/workflows/ci-foundation-browser-drift.sh` | `ee447c34e1b63756a35f6abe166c1a2eb10adbc75638847f23d53ebd671f8aad` |

## Downstream impact

- TF-02/TF-05 may extend the root strict TypeScript baseline; they must not
  weaken strictness silently.
- TF-07 consumes the browser support matrix and owns actual browser evidence.
- TF-08 consumes the same-origin proxy boundary and image-pin policy.
- TF-09 remains the only writer for manifests and `pnpm-lock.yaml`.
- No API/schema/authorization contract changed in TF-01.
