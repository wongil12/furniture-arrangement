# TF-01 toolchain, browser and image matrix

- Evidence date: 2026-08-09 (Asia/Seoul)
- Owner: Backend Developer
- Policy: production/CI runtime and container references use exact patch or OCI
  multi-platform index digest; supported browsers cover the current and previous
  stable major line as observed on the evidence date.

## Runtime and workspace tools

| Item | Pin | Evidence |
|---|---|---|
| Node.js | `24.19.0` | Node v24 LTS; official distribution index dated 2026-08-03 |
| pnpm | `11.16.0` | DEC-011 and root `packageManager`/lockfile |
| Turborepo | `2.10.7` | DEC-011 and root development dependency |
| TypeScript | `7.0.2` | DEC-011 and root development dependency |

Node 24 remains an LTS release and is supported through the end of April 2028.
CI fails within 90 days of `2028-04-30`. It also runs weekly, fails when this
matrix has not been reviewed for 45 days, and independently fetches the official
Chrome, Edge, Firefox, and Safari full history/channel sources with per-request
and whole-step bounds. The gate derives the newest two distinct stable lines
without using the checked-in major pins, requires descending adjacent release
order, and then compares the exact versions. Schema, empty-set, duplicate,
ordering, adjacency, or checked-in/source mismatch fails closed immediately.

## Supported browser matrix

| Browser | Current stable | Previous stable | Evidence basis |
|---|---:|---:|---|
| Chrome desktop (Windows) | `151.0.7922.109` | `150.0.7871.189` | Chromium Dash stable release API, queried 2026-08-09 |
| Microsoft Edge | `151.0.4129.72` | `150.0.4078.110` | Microsoft Edge enterprise update API, queried 2026-08-09 |
| Firefox desktop | `153.0.3` | `152.0.6` | Mozilla versions/history APIs, queried 2026-08-09; current released 2026-08-04 |
| Safari | `26.6` (`20624.4.5`) | `26.5` (`20624.2.5`) | Apple Safari documentation JSON, queried 2026-08-09; current released 2026-07-27 |

These are support targets, not TF-01 browser-execution evidence. TF-07 owns the
eventual Playwright/manual browser runs and must consume or deliberately update
this matrix through the review gate.

## Container images

| Purpose | Exact image | OCI index digest |
|---|---|---|
| Node CI | `node:24.19.0-bookworm-slim` | `sha256:3638d9a6fe4030bd716be989438248074489337ba3275657f93595428be4fc03` |
| PostgreSQL local dependency | `postgres:18.4-bookworm` | `sha256:882236b897e39051d2368c5ccc6cda944904723506b2dfc97f2a8f5bc9afa382` |
| Redis local dependency | `redis:8.2.7-bookworm` | `sha256:d30960f73a599496d8b2802c97758bab6b1cd421fd06337f837779c47a57e1f3` |
| Nginx config parser | `nginx:1.30.4` | `sha256:46ccc48fbb1f5a43167f2ee2c279c122b96eec5d976e7f4e1e0780f59a51b4d6` |

The digests are the Docker Registry `Docker-Content-Digest` for each
multi-platform OCI index, not an architecture-specific child manifest. The
PostgreSQL 18 volume mounts `/var/lib/postgresql`, matching the official image's
versioned `PGDATA` layout.

## Primary sources

- Node release index: <https://nodejs.org/dist/index.json>
- Node support policy: <https://nodejs.org/en/about/previous-releases>
- Chrome stable API: <https://chromiumdash.appspot.com/fetch_releases?channel=Stable&platform=Windows>
- Edge enterprise update API: <https://edgeupdates.microsoft.com/api/products?view=enterprise>
- Firefox current version API: <https://product-details.mozilla.org/1.0/firefox_versions.json>
- Firefox stability history API: <https://product-details.mozilla.org/1.0/firefox_history_stability_releases.json>
- Safari release notes JSON: <https://developer.apple.com/tutorials/data/documentation/safari-release-notes.json>
- Nginx 2026 releases: <https://nginx.org/2026.html>
- PostgreSQL official image `PGDATA` notes: <https://github.com/docker-library/docs/blob/master/postgres/README.md#pgdata>
- OCI manifests: <https://registry-1.docker.io/v2/>

## Change boundary

Changing pnpm, Turbo, TypeScript, a manifest, or `pnpm-lock.yaml` returns to the
TF-09 single-writer checkpoint. Image/browser patch refreshes remain TF-01/TF-08
infrastructure work and require Reviewer evidence; a major runtime or support
policy change also requires a shared decision update.
