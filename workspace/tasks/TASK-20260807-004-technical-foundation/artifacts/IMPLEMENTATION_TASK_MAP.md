# 후속 구현 태스크 맵

- 기준: `TECHNICAL_FOUNDATION.md` 권고안과 승인된 product/architecture/api 계약
- 원칙: 각 태스크는 한 역할이 shared 파일의 단일 소유자다. 계약 변경은 구현 전에 DEC/Reviewer 절차로 반환한다.

## 1. 선행 순서

```text
TASK-004 done (Reviewer pass + Gmail 사용자 승인)
  └─► TF-09-A bootstrap manifest/lockfile checkpoint (single writer)
       └─► TF-01 workspace/CI scaffold + baseline verification
            └─► TF-02 domain + API contract source + migrations
                 ├─► TF-03 API Draft/publish/reading
                 ├─► TF-04 API auth/safety/operations
                 └─► TF-05 Web shell/API client [TASK-002 explicit handoff 필요]
                       └─► TF-06 Web editor/public flows [TASK-002 user approval + handoff 필요]
                              └─► TF-07 Frontend browser/E2E evidence
TF-01 + TF-03 + TF-04 ─► TF-08 Backend topology/operational evidence ─► Reviewer release gate
```

모든 TF 구현 태스크의 공통 선행은 **`TASK-004 done`**이다. 이는 Reviewer Blocker/Major 0과 동일 Gmail thread의 사용자 명시 승인 증빙까지 포함하며, `user_approval` 또는 FE/BE feasibility 통과만으로는 시작할 수 없다. TF-09-A가 먼저 최소 manifest/lockfile을 만들고, 그 뒤 TF-01이 scaffold와 baseline을 검증하므로 최초 단계는 순환하지 않는다. TF-03/04는 TF-02가 만든 versioned contract에만 의존해 병렬화할 수 있다. `packages/contracts`/`packages/domain`은 TF-02 이후 Frontend가 직접 수정하지 않는다. TASK-002는 core frame과 Reviewer visual review를 마쳤고 현재 **사용자 승인 및 explicit handoff 대기**다. 따라서 TF-05/06은 그 handoff 전에는 시작하지 않는다. TF-06 완료에는 TASK-002 사용자 승인 뒤의 visual handoff가 필수다. TF-01~04의 Backend 기반 작업은 이 UX handoff와는 독립이지만 TASK-004 approval gate에는 종속한다.

## 2. 실행 태스크와 파일 소유권

| ID | 소유자 | 선행 | 목적 | 소유 파일 | 완료 조건 |
|---|---|---|---|---|---|
| TF-09 `workspace-manifest-integrator` | Backend Developer (single writer) | TASK-004 **done**; TF-09-A before TF-01, then serial checkpoints after TF-02, TF-03/04, TF-05/06 | all workspace dependency/manifests and lockfile integration | root `package.json`/scripts, `apps/*/package.json`, `packages/*/package.json`, `pnpm-lock.yaml`, `.npmrc` | **09-A:** minimal root/app/package manifests, exact bootstrap tool versions and lockfile, then clean install/workspace discovery. Later checkpoints accept dependency request (package, version, rationale, affected workspace); TF-09 alone changes manifest/lockfile and hands clean install + affected consumer build/typecheck evidence back. TF-09 stays active until its last checkpoint. |
| TF-01 `workspace-ci-infra` | Backend Developer (foundation owner) | TF-09-A | Node LTS/pnpm/Turbo config, container local env, baseline CI | `pnpm-workspace.yaml`, `turbo.json`, root tsconfig, `infra/compose/`, `.github/workflows/ci-*` | Node patch/manager/tool/browser matrix and image digest pinned; uses TF-09-A manifests for clean install/workspace discovery, local PostgreSQL+Redis health, root lint/typecheck/CI configuration parsing and SPA fallback rule. **Web/API/package build·unit evidence is not a TF-01 prerequisite**; it follows TF-02/09 checkpoints. |
| TF-02 `domain-contract-migrations` | Backend Developer | TF-09 initial checkpoint | browser/server/test contract exports, pure P0 domain, SQL migrations/fixture | `packages/domain/`·`packages/contracts/` **excluding manifest**, `apps/api/src/db/`, `infra/migrations/` | browser bundle audit + runtime DTO/version/safe-integer decoders; OpenAPI diff; physical safety target FK/XOR/deferred audit guard; immutable/restricted audit permissions; migration advisory lock/checksum/DDL policy and DB contract tests; missing approved test-case catalog gaps are returned through TF-10 before TF-03 |
| TF-10 `approved-test-catalog-clarification` | Backend Developer → Planner/Reviewer/user approval | TF-02; before TF-03 completion | approved TEST_CONTRACT의 dangling suite reference를 실제 case로 보완하는 별도 계약 문서 태스크 | 별도 `workspace/tasks/<new-task-id>/`의 proposal/review/handoff; 승인 전 `docs/api/` 수정 금지 | `PUB-*`/`TX-*`라는 미정 ID를 완료 조건에서 사용하지 않는다. 누락된 public-list/time-order 및 transaction-fault case는 실제 정의된 새 승인 IDs와 FR/NFR mapping을 얻은 뒤에만 TF-03 acceptance에 편입한다 |
| TF-03 `api-draft-publication` | Backend Developer | TF-02, TF-09 checkpoint, TF-10 approved catalog | Draft, validation, cursor, publish, public Post/Comment/Proposal read | `apps/api/src/modules/drafts/`, `posts/`, `proposals/`, `comparison/` **excluding manifest** | defined DRAFT-01~17, PROP-01~12, CMP-01~08, VER-01~10, AUTH-05/06/08/09, SAFE-04/17 and approved TF-10 public/fault IDs; PostgreSQL cursor/lock/retry/transaction evidence |
| TF-04 `api-auth-safety-ops` | Backend Developer | TF-02, TF-09 checkpoint | PostgreSQL session/CSRF, feedback, withdrawal/report/takedown, quota/audit | `apps/api/src/auth/`, `feedback/`, `safety/`, `ops/`, `infra/ops/` **excluding manifest** | session idle/absolute TTL, rotate/logout/revoke/outage 503; OIDC PKCE state/nonce/returnTo/internal grants; CSRF cookie/header lifecycle; exact anon scope + hashed claim `expiresAt ≥ idempotency expiresAt`, requestHash raw token 제외; Redis reservation/DB fault isolation; AUTH-01~12/FDBK-01~18/SAFE-01~32/PROXY-01~21/IDEM-01~10/OBS-01~08 and OQ-05 cleanup-off evidence |
| TF-05 `web-shell-contract-client` | Frontend Developer | TF-02 + TF-09 checkpoint + TASK-002 user approval and explicit partial-start handoff | nonvisual contract client, auth/error state, reducer spike/test harness | `apps/web/src/app/`, `lib/api/`, `features/auth/` **excluding manifest** | browser decoder failure safe UI/observability, 401/403/404/409/422/429/503 actions, CSRF/returnTo/input preservation, idempotency intent manager; **no final UI tokens/layout/screenshots** without approved UX handoff |
| TF-06 `web-editor-public-flows` | Frontend Developer | TF-03, TF-04, TF-09 checkpoint, TASK-002 user approval + visual handoff | SVG editor and public/safety UI | `apps/web/src/features/`, `components/`, `packages/ui/`, frontend `tests/` **excluding manifest** | remote/local/transient reducer boundary, immutable save snapshot/409 preserve/delete undo geometry recheck; F1~F5 integration; automatic a11y and A11Y-01~06 manual evidence at 320/768/1024/1440 + 200/400%; UX visual handoff evidence mandatory |
| TF-07 `web-browser-e2e-evidence` | Frontend Developer | TF-03~06 | compose E2E, browser/accessibility/visual evidence | `tests/e2e/`, frontend browser artifact config | E2E-01~11, deep-link/returnTo/API no-store, keyboard/touch, manual A11Y matrix, Figma visual evidence; consumes but does not edit Backend operational artifacts |
| TF-08 `backend-topology-operational-evidence` | Backend Developer | TF-01, TF-03, TF-04; provider/region decision | production topology, load/migration/backup/release evidence | `tests/performance/`, `scripts/verify-*`, `infra/production/`, `.github/workflows/release-*` | same-origin edge/TLS/proxy CIDR-hop/raw-IP log policy, secret rotation, DB pool/PITR, Redis topology/key-slot, one-shot migration identity; PERF-01~06, backup/restore, migration/API rollback, proxy-spoof/Redis failure/staging smoke |

`apps/api`·`infra`와 shared contract/domain overlap은 TF-02→03/04 및 TF-01→08 handoff로 해소한다. TF-03와 TF-04는 API module directories를 분리하고 common auth/database middleware는 TF-04 단일 소유다. 모든 manifest·root script·lockfile은 TF-09만 수정한다. 병렬 태스크는 dependency request만 handoff하고 TF-09 serial checkpoint 뒤 clean install/consumer build/typecheck를 확인한다. TF-07은 `tests/e2e/`만, TF-08은 `tests/performance/`·`scripts/verify-*`·release workflow만 소유한다. Reviewer는 두 증거를 소비하며 같은 파일을 동시 수정하지 않는다.

## 3. contract handoff 규칙

| 생산물 | 생산자 | 소비자 | handoff 최소 내용 |
|---|---|---|---|
| browser/server/test TypeBox/JSON Schema + generated OpenAPI | TF-02 Backend | TF-03/04/05/06 | exact export path, runtime decode/version policy, generated diff, bundle audit, consumer typecheck |
| Geometry fixture/golden checksum | TF-02 Backend | TF-06 Frontend, TF-07 | fixture ID, expected conflict/order, property seed, browser parity result |
| Auth/session/CSRF/challenge adapter | TF-04 Backend | TF-05/06 Frontend | redirect/cookie/header rotation, `returnTo`, 401/403/503 actions, exact issuer/jti hash scope, no secret/token exposure |
| endpoint/operation idempotency matrix | TF-03/04 Backend | TF-05/06/07 | intent-key creation/reuse/normal payload snapshot, replay/recovery semantics, test IDs |
| screen and manual a11y evidence | TF-06 Frontend | TF-07/Reviewer | UX screen ID, A11Y-01~06 device/browser/AT procedure and capture, Figma sign-off |
| operational/topology evidence | TF-08 Backend | Reviewer/TF-07 | topology/provider decision, performance/backup/migration/proxy/Redis evidence |

## 4. 승인된 요구사항·테스트 증거 추적

아래 표는 현재 승인 `TEST_CONTRACT.md`에 **실제로 정의된 ID만** 사용한다. 추적표에만 있고 case가 정의되지 않은 `PUB-*`·`TX-*`는 TF-03의 완료 증거나 CI gate가 아니다. 해당 public list/time-order 및 transaction-fault coverage는 TF-10이 실제 승인 ID·입력·기대 결과를 추가한 뒤에만 수용 기준에 들어간다.

| 승인 요구사항 | 현재 정의된 TEST_CONTRACT ID | evidence 소유 TF | 소비자 / CI artifact |
|---|---|---|---|
| FR-01, NFR-02 | AUTH-01~12 | TF-04 | TF-05/07; API security report |
| FR-02, FR-06, FR-12 | DRAFT-01~17, IDEM-01~10, DRAFT-09 | TF-03 | TF-05/06/07; DB/API transaction report |
| FR-03~05, NFR-01 | GEO-V1-01~19, HASH-01~04 | TF-02 | TF-06/07; fixture checksum/property report |
| FR-07~10 | DRAFT-08, AUTH-05/06/08/09, PROP-01~12, CMP-07~08, SAFE-04/17; **TF-10 approved public/fault IDs** | TF-03 | TF-06/07; public-read/visibility API report |
| FR-11 | CMP-01~08 | TF-03 | TF-06/07; comparison integration report |
| FR-13~14, NFR-03 | E2E-01~11, A11Y-01~06 manual evidence | TF-06/07 | Reviewer browser/a11y artifact |
| FR-15, NFR-06 | SAFE-01~32, PROXY-01~21 | TF-04 | TF-07/08; safety/proxy fault report |
| FR-20 | FDBK-01~18 | TF-04 | TF-06/07; feedback API report |
| NFR-04 | OBS-01~08 | TF-04 | TF-08; redaction/alert report |
| NFR-07 | VER-01~10 | TF-02/03 | TF-06/07; decoder/version report |
| P0 performance | PERF-01~06 | TF-08 | Reviewer release artifact |
| migration/compatibility | MIG-01~11 | TF-02/08 | migration checksum/restore report |

## 5. review gates

1. Approval gate: FE/BE feasibility 통과는 Reviewer 재검토의 입력일 뿐이다. Reviewer Blocker/Major 0 및 동일 Gmail thread의 명시 사용자 승인으로 TASK-004가 `done`이 되기 전에는 TF-01~10 또는 제품 코드·manifest·lockfile·CI/infra·migration·shared package·provider account/secret을 시작/변경할 수 없다.
2. Frontend implementation gate: TASK-002의 core frames와 Reviewer visual review는 완료됐지만 사용자 승인·explicit handoff가 남아 있다. TF-05/06은 그 handoff 전 시작할 수 없고, TF-06 완료에는 approved UX visual handoff evidence가 필수다.
3. Reviewer gate: both findings are incorporated without changing approved product/API behavior; only then TASK-004 can proceed to user approval preparation.
4. Implementation gate: TF-01 cannot introduce provider secrets or a non-approved retention cleanup. Any new API field, status, permission, coordinate rule, retention policy, or R3/R4 exposure returns to Planner/DEC before coding.

## 6. risks retained by task

| Risk | Owner | Mitigation / stop condition |
|---|---|---|
| OIDC/challenge vendor cannot meet `issuer+jti` or regional/privacy requirement | Backend | keep adapter uncommitted; stop provider integration and request a provider decision |
| DB abstraction cannot express deferred subtype guard/immutable trigger | Backend | use SQL migration/repository escape hatch; do not weaken constraint |
| SVG editor does not meet pointer/touch performance or a11y evidence | Frontend | benchmark 20 furniture fixture; use DOM list/Inspector as canonical interaction and escalate renderer change |
| TASK-002 UX approval/handoff pending | Designer/Frontend | core frames·Reviewer visual review는 완료. 사용자 승인과 explicit handoff 전 TF-05/06 시작 불가, final visual/release도 handoff 전 blocked |
| OQ-05 retention is undecided | Planner | audit/report cleanup stays disabled; no time-based delete implementation |
| provider/region/topology undecided | Backend/Planner | TF-08 production deploy/release blocked; provider account/secret 생성 금지 |
