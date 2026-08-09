# 기술 기반 권고안 — feasibility 반영본

- 태스크: `TASK-20260807-004-technical-foundation`
- 상태: Reviewer changes requested 반영 후 재검토 대기
- 기준: 승인된 `docs/product/*`, `docs/architecture/*`, `docs/api/*`, DEC-002~009
- 경계: 이 문서는 구현 방법의 권고안이다. API shape, 도메인 불변식, 상태 코드, 보존 정책을 변경하지 않는다.

## 1. 목표와 제약

P0은 20개 이하 가구의 2D 편집, Draft의 불완전 저장과 조건부 공개, 불변 Snapshot/Proposal, 권한 은닉, Feedback 상태, withdrawal/report/audit를 하나의 서비스에서 재현해야 한다. 특히 publish·상태 변경·안전 회수는 DB 제약과 원자 transaction이 필요하고, `GET /drafts`는 15분 membership snapshot cursor를 보장해야 한다.

따라서 초안의 우선순위는 “빠른 화면 생성”보다 다음 순서다.

1. PostgreSQL 제약과 SQL transaction으로 불변성·경쟁·audit을 강제한다.
2. Web과 API가 같은 TypeScript 계약·순수 geometry를 소비하되, 앱이 DB 구현을 공유하지 않는다.
3. 브라우저 세션과 익명 신고 토큰을 서로 다른 보안 경계로 둔다.
4. 단위/DB/API/E2E/성능 시험을 CI에서 계층적으로 실행한다.

## 2. 후보와 권고

| 영역 | 후보 | 권고 | 선택 이유·제약 |
|---|---|---|---|
| 런타임 | Node.js Active LTS, Current | **Node.js 24 LTS 계열** | 운영은 LTS만 사용한다. TF-01이 exact patch를 `engines`·Corepack·`.node-version`/동등 도구와 CI image digest에 함께 고정한다. |
| 언어/패키지 | TypeScript + npm/yarn/pnpm | **TypeScript strict + pnpm workspace** | API/도메인/UX DTO를 정적으로 연결하고 workspace 경계를 작게 유지한다. |
| 빌드 오케스트레이션 | npm scripts, Nx, Turborepo | **Turborepo** | app/package별 build·test cache와 의존 순서를 명시한다. Nx는 generator/graph 요구가 커질 때만 재검토한다. |
| Web | React+Vite, Next.js | **React + Vite SPA** | 승인 API가 별도 서비스이고 P0에 SSR/SEO 요구가 없다. public URL은 client route로 제공한다. SSR/검색 요구가 승인되면 Next.js를 별도 ADR로 재검토한다. |
| 편집 렌더링 | SVG/DOM, Konva/Fabric, WebGL | **React SVG renderer + DOM 목록/Inspector** | 20개 가구 규모와 mm `viewBox`에 충분하다. pointer/touch는 SVG, 키보드·낭독기는 동일 상태를 쓰는 목록/속성 패널로 제공한다. Canvas 라이브러리는 성능 증거 없이는 추가하지 않는다. |
| API | Fastify, NestJS, Express | **Fastify + JSON Schema/TypeBox adapter** | 요청 검증·OpenAPI 생성·plugin/module 경계를 가볍게 둔다. Express는 검증/observability 조립 비용, NestJS는 P0의 단순 모듈 대비 프레임워크 의존성이 더 크다. |
| 데이터 접근 | full ORM, query builder+driver, raw SQL only | **`pg` + Kysely, versioned SQL migration** | 일반 query는 typed builder로 작성하고 deferred trigger, immutable guard, partial index, `FOR UPDATE`/CTE는 명시 SQL로 관리한다. ORM을 추가해 DB 제약을 우회하지 않는다. |
| 주 DB | PostgreSQL, document DB | **관리형 PostgreSQL** | FK/unique/check/partial index/deferred trigger와 transaction·rollback 계약을 직접 지원한다. |
| 단기 상태 | 없음, Redis/Valkey | **Redis 호환 managed rate-limit store** | rate-limit reservation만 사용한다. Draft cursor, anonymous challenge claim, session은 PostgreSQL에 둬 Redis↔DB 원자성 오인을 없앤다. Redis 장애는 Comment/Proposal/Report 새 명령만 503 fail-closed한다. |
| 인증 | 자체 비밀번호, OIDC/OAuth | **OIDC authorization-code+PKCE + PostgreSQL server session** | provider 선택을 `AuthGateway` 뒤에 숨긴다. 브라우저에는 opaque session cookie만 두고 principal/role은 API middleware가 제공한다. |
| 익명 신고 | 임의 client token, challenge issuer adapter | **검증 가능한 challenge issuer adapter** | issuer/audience/action/expiry/필수 `jti` 검증 뒤 single-use와 idempotent replay를 구현한다. feasibility는 adapter 가능성만 확인하며 vendor/region·비용/privacy 승인·account/secret 생성은 TF-08의 명시 decision 뒤에만 한다. |
| 검증 | Jest/Vitest, Playwright, Testcontainers | **Vitest + Testcontainers + Playwright + k6** | 순수 geometry, 실제 PostgreSQL/Redis transaction, API security, F1~F5, 계약 성능 예산을 각각 검증한다. |
| 배포 | serverless-only, container | **containerized API + static Web + managed PostgreSQL/Redis** | migration job과 API release 순서를 분리하고, 특정 cloud provider 선택은 운영 권한/비용 검토 뒤 결정한다. |

Node release 정책상 production은 LTS 계열을 사용한다. Node.js 공식 릴리스 현황에서 2026-08-07 기준 v24는 LTS이므로 이 기준선을 쓴다. TF-01은 Node·pnpm·Turbo·Fastify·TypeBox·pg·Kysely·PostgreSQL·Redis·Testcontainers·Playwright의 exact version, container digest, 지원 browser matrix(Chrome/Edge/Firefox/Safari의 현재·직전 안정 버전)를 lockfile/CI 설정에 기록하고 정기 업데이트/EOL gate를 둔다.

## 3. 모노레포와 의존 방향

```text
apps/web ───────────────► packages/ui
   │  └─────────────────► packages/contracts
   │  └─────────────────► packages/domain
   │
   └── HTTP only ───────► apps/api

apps/api ───────────────► packages/contracts
   └────────────────────► packages/domain
   └────────────────────► PostgreSQL / Redis / OIDC / challenge issuer

packages/ui ────────────► packages/contracts (표현용 타입만, 선택적)
packages/domain/browser ─► 없음 (순수 geometry/text/state만)
packages/domain/test ────► browser (fixture/property generator만)
packages/contracts/browser ─► TypeBox runtime validator만
packages/contracts/server ──► TypeBox runtime validator만
```

| 위치 | 책임 | 금지 의존 | 기본 소유자 |
|---|---|---|---|
| `apps/web/` | route, server-state, SVG editor, a11y, API client, web test | DB driver, auth provider secret, SQL/migration | Frontend Developer |
| `apps/api/` | Fastify route, auth middleware, command/service, repository, API test | React/UI package, browser token parsing | Backend Developer |
| `packages/domain/browser` | mm/geometry/text/state predicate와 browser-safe decoder 보조 | Fastify, React, DB/Redis, Node crypto, clock/network | Backend Developer for initial contract task |
| `packages/domain/test` | fixture generator/property helper | Web production entry | Backend Developer for initial contract task |
| `packages/contracts/browser` | DTO type, success/list/error/version runtime decoder | Fastify/provider/DB/Node-only adapter | Backend Developer for initial contract task; FE review required |
| `packages/contracts/server` | TypeBox route schema/OpenAPI source | React/UI/DB/provider | Backend Developer for initial contract task |
| `packages/ui/` | token, accessible base component, shared presentational UI | API/DB/auth implementation | Frontend Developer |
| `infra/`, `.github/`, `scripts/` | container, env example, CI, deploy/migration scripts | application business rule duplication | Backend Developer; TF-01 baseline → TF-08 production handoff |
| `tests/e2e/` | cross-app Playwright/browser accessibility evidence | private repository API bypass | Frontend Developer; Backend supplies fixtures |
| `tests/performance/` | k6, migration/backup/restore operational evidence | browser component assertions | Backend Developer |

공유 `packages/contracts`와 `packages/domain`은 TF-02에서 Backend가 단일 소유한다. `package.json` conditional export는 browser/server/test subpath만 노출하고 root import를 금지한다. browser entry에는 DB·provider·Node builtin·fixture가 번들되지 않는 audit을 둔다. 모든 API success/list/error는 browser runtime decoder가 discriminant·UTC RFC3339·opaque cursor·정수 mm/안전 정수·schema/geometry version을 검사한다. unknown/malformed DTO는 캐스팅하지 않고 requestId가 있는 안전 오류 UI와 민감값 없는 관측 이벤트로 수렴한다. OpenAPI artifact는 CI 생성·diff 검사하며 `docs/api`를 직접 덮어쓰지 않는다.

### 3.1 workspace manifest와 lockfile 단일 writer

TF-09 Backend integrator만 root·app·package `package.json`, root scripts, `.npmrc`, `pnpm-lock.yaml`을 수정한다. **TF-09-A bootstrap checkpoint**가 TF-01보다 먼저 최소 manifest/lockfile과 workspace discovery를 만들고, TF-01은 그 결과 위에서 CI/compose baseline을 검증한다. TF-02~08은 manifest를 수정하지 않고 dependency request(이름·정확한 version·근거·영향 workspace)를 TF-09에 handoff한다. TF-09은 TF-02 뒤, 병렬 TF-03/04 뒤, TF-05/06 뒤의 직렬 merge checkpoint에서만 dependency를 합치고 clean install·affected consumer build/typecheck를 증빙한다. 따라서 단일 lockfile을 병렬 태스크가 갱신하지 않고 최초 단계도 순환하지 않는다.

### 3.2 Web state와 명령 수명주기

Web은 (a) 서버 query/cache, (b) 로컬 Draft/Proposal document·selection·validation UI, (c) transient pointer/keyboard/touch·camera·delete-undo 상태를 분리한다. remote refresh는 dirty document를 덮어쓰지 않는다. 모든 pointer/touch/keyboard/property 변경, 삭제·10초 undo는 같은 pure reducer/command와 `packages/domain/browser` geometry validator를 거친다.

저장 시 reducer는 immutable normalized payload snapshot과 새 intent ID/`Idempotency-Key`를 만든다. 네트워크 재시도는 같은 key+snapshot을 재사용하고 새 사용자 의도만 새 key를 만든다. 저장 중 후속 입력은 별도 dirty state로 남고 성공 응답은 해당 snapshot만 reconcile한다. 409는 로컬 입력을 유지한 채 최신본 조회·명시적 재열기만 제공하며 자동 병합하지 않는다. `clean/dirty/saving/saved/invalid/save_failed/conflict/session_expired`와 삭제 confirm/undo·focus fallback은 unit/component/E2E 증거가 필요하다.

## 4. DB, transaction, idempotency, cursor

### 4.1 저장소 원칙

- PostgreSQL constraint가 마지막 방어선이다: Draft 상태 check, Draft→Post unique, Snapshot child FK, Proposal complete set, Feedback subtype deferred guard, revision/event unique, immutable Snapshot/audit write guard를 migration SQL로 만든다.
- TF-02는 physical invariant inventory를 migration test와 함께 만든다. safety/report/audit target은 type별 FK + 정확히 하나의 target XOR check(또는 동등 subtype table)로 보장하고, `ACTIONED` linked audit은 action=`CONTENT_TAKEN_DOWN`·같은 target을 deferred guard로 검사한다. application write role은 Audit/Snapshot UPDATE·DELETE와 restricted `reasonNote` SELECT 권한이 없고, AUDITOR/승인 incident role만 최소 projection으로 읽는다.
- repository는 aggregate별 command 함수를 제공한다. `saveDraft`, `publishDraft`, `createComment`, `createProposal`, `changeFeedbackStatus`, `withdraw`, `takedown`, `createReport`, `changeReportStatus` 외 generic UPDATE endpoint를 만들지 않는다.
- 모든 쓰기는 request-scoped transaction client를 받고, idempotency record·도메인 row·event/audit를 같은 transaction에서 기록한다. audit write 실패는 해당 safety/publish command 전체를 rollback한다.
- `revision`/`statusRevision`은 `WHERE id = $id AND revision = $expected` 또는 row lock으로 조건부 갱신한다. 성공 row 0개는 안전한 409/404 predicate 순서로 변환한다.

### 4.2 필수 command transaction 경계

| 명령 | transaction에 반드시 포함할 것 | 경쟁 처리 |
|---|---|---|
| Draft PUT | owner/ACTIVE predicate, expected revision update, validation summary, idempotency result | 동시에 같은 revision이면 하나만 200, 나머지 409 |
| Draft publish | ACTIVE/revision/publishable, Snapshot+children, Post, Draft terminal, `DRAFT_PUBLISHED` audit, idempotency | unique `sourceDraftId`/`publishedPostId`; 이미 PUBLISHED는 `ALREADY_PUBLISHED` |
| Comment/Proposal | effective public parent, Feedback header+subtype, placement set, disclosure evidence, idempotency | quota는 transaction **전** Redis reservation; parent 회수와 경쟁 시 public orphan 없음 |
| Feedback status | effective public, Post owner, expected status revision, header/event/count projection, idempotency | same value는 event 없는 `NO_CHANGE`; stale는 409 |
| withdrawal/takedown | authorization, own visibility fact, parent cascade visibility predicate, audit, idempotency | author·moderator fact는 함께 보존 |
| Report 생성 | target effective-public 재확인, PostgreSQL hashed challenge claim, Report `OPEN/0`, `REPORT_CREATED` audit, idempotency result | claim/회수 경쟁에도 hidden 신규 Report·partial audit 없음 |
| Report status | MODERATOR/assignee predicate, expected revision, status event, linked takedown audit, audit/idempotency | claim 경쟁은 하나 200/하나 409 |

### 4.3 idempotency 구현

`idempotency_records`는 `(scope_id, operation, key)` unique, request hash, 최초 status/code/resource/event ID, 생성/만료 시각을 가진다. 정규화는 API 계약의 trim/JCS·순서 규칙만 쓰며 raw body, session, challenge token은 저장하지 않는다. replay는 첫 결과를 그대로 반환하고 quota/event/audit를 추가하지 않는다. 보장 창은 최소 24시간이다.

인증 요청 scope는 `user:{principalId}`이다. anonymous scope는 allowlisted canonical issuer로 만든 정확한 `anon-challenge:{SHA256(issuer + NUL + jti)}`다. raw token·raw jti는 DB/cache/log/metric에 저장하지 않는다. anonymous `requestHash`는 검증된 scope와 정규화한 비-token body만 사용하며 raw `challengeToken`은 제외한다. challenge 서명·issuer/audience/action·`jti` 형식만 검증해 scope를 만든 뒤 기존 idempotency record를 먼저 조회한다. exact key/hash 성공 replay는 만료 뒤에도 24시간 결과를 반환한다. record가 없을 때만 current expiry와 PostgreSQL `(issuer,SHA256(jti))` unique claim을 transaction 안에서 생성한다; claim `expiresAt`은 해당 idempotency record `expiresAt` 이상(최소 24시간)이다. 새 key의 중복 jti는 거절한다. JWKS rotation/unknown `kid`/clock skew/issuer outage는 anonymous Report만 fail-closed한다.

Rate quota는 PostgreSQL transaction의 일부가 아니다. 새 command만 `(scope, operation, Idempotency-Key, requestHash)` Redis Function/Lua reservation을 먼저 요청하고, 동일 key/hash 재시도는 counter를 늘리지 않는다. reservation은 이후 422/DB rollback에도 승인 계약대로 유지한다. Redis 성공→DB fault, DB commit→응답 유실, Redis restart, 20개 동시 동일 key를 TEST_CONTRACT evidence로 검증한다.

모든 DB command는 외부 Redis/OIDC/JWKS 호출을 시작 전에 끝낸다. 고정 lock order는 `Post → Feedback/Report → safety fact/status event/audit → idempotency result`이며, Draft publish는 `Draft → Snapshot/Post → audit → idempotency`다. `lock_timeout`·`statement_timeout`·transaction timeout을 설정하고 SQLSTATE `40001`/`40P01`만 동일 command/hash로 최대 2회 bounded retry한다. 그 외 constraint/권한 오류는 retry하지 않고 안전한 409/503으로 수렴한다.

### 4.4 Draft cursor

`GET /drafts`의 15분 snapshot은 PostgreSQL `draft_list_snapshots` header/member다. member row에는 `snapshotId`, `draftId`, frozen `sortUpdatedAt`, `sortId`만 보관하며 owner/filter/expiry는 header에서 검증한다. cursor에는 current/previous signing key로 서명한 snapshot ID와 마지막 tuple만 두고, document·Post 제목·사용자 정보를 넣지 않는다. header/member 생성은 transaction, owner/filter binding·per-owner 100 Draft·refresh abuse rate limit·primary DB routing·정렬 index를 갖춘다. decode/expiry 실패는 내용 차이 없는 400, refresh는 새 snapshot이다.

이 TTL cursor cleanup은 OQ-05의 Audit/Report 보존 삭제와 별개다. OQ-05 결정 전 Audit/Report cleanup은 계속 비활성이다.

## 5. 인증, CSRF, 익명 신고

### 5.1 인증 경계

Web은 API를 같은 origin `/api` reverse proxy로 호출한다. PostgreSQL session table은 session ID hash, user ID, internal grant version, issued/idle/absolute expiry, revoked/rotated 시각만 저장한다. login·privilege grant 변경에는 session/CSRF를 회전하고, logout/revocation은 즉시 무효화한다; DB/session dependency outage는 authenticated command에 503이며 401로 위장하지 않고 unauthenticated public GET은 session lookup을 하지 않는다. session ID는 opaque이며 cookie는 `Secure`, `HttpOnly`, `Path=/`, 가능한 경우 `__Host-`, `SameSite=Lax`다. API는 cookie에서 직접 owner/role을 믿지 않고 session→`principal.userId`와 승인된 internal grant source의 role을 middleware context로 설정한다.

OIDC는 exact redirect allowlist, PKCE S256, transaction-bound state/nonce, issuer/audience/signature/expiry/nonce 검증, callback one-time use와 same-origin relative `returnTo` allowlist를 사용한다. static SPA는 session 발급·회전 때 서버가 보내는 readable `__Host-csrf` non-auth cookie 값을 `X-CSRF-Token`에 반사한다. 값은 server-side session에 결합·회전·만료되므로 다른 session token은 403이다. 이는 새 API endpoint를 추가하지 않으며, endpoint 방식이 필요해지면 구현 전 계약/DEC 절차로 반환한다. unsafe method는 Origin 검사·session-bound custom header·`Content-Type: application/json`을 모두 요구한다. API는 token/세션 값을 error, audit, app log에 기록하지 않는다.

### 5.2 anonymous report

`ChallengeVerifier`는 issuer key/JWKS, audience, action, expiry, printable 16~128 char `jti`를 검증한다. application은 raw IP를 저장하지 않고 trusted-proxy 구성으로 선택한 canonical client IP에 회전 HMAC marker를 만든다. Redis에는 current/previous day quota reservation만 두고, single-use는 PostgreSQL hashed claim에 둔다. proxy/key/challenge/rate store가 불완전하면 anonymous Report만 503 fail-closed이며 Draft save/publish·Feedback status·public GET을 함께 멈추지 않는다.

## 6. 검증, CI, 배포

| 단계 | 도구/실행 환경 | 통과 기준 |
|---|---|---|
| format/lint/typecheck | pnpm + TypeScript strict + ESLint/Prettier | 모든 package build와 import boundary 통과 |
| unit/property | Vitest, fast-check | geometry/text/hash/state/cursor codec; seed와 최소 반례 보존 |
| DB/API integration | Testcontainers PostgreSQL + Redis | `TEST_CONTRACT.md`의 transaction, race, auth, proxy/HMAC, migration fixture |
| Web/component | Vitest + Testing Library | keyboard/touch 상태와 API error mapping |
| E2E | Playwright, compose stack | F1~F5/E2E-01~11, 320/768/1024/1440, deep-link/returnTo/API no-store smoke, keyboard/error/idempotency intent |
| performance | k6 or 동등 HTTP load runner | PERF-01~06 조건과 p50/p95/p99 evidence |
| security | dependency/license/secret scan, container scan | critical finding 없이 release; secrets are never in repo |

PR CI 순서는 `lint → typecheck → unit → contract generation/diff → DB migration + integration → web build → E2E smoke`다. nightly 또는 release candidate에서는 full E2E, fuzz, 15분 load, migration rollback/backup restore를 실행한다. flaky/skipped test는 Reviewer 승인 없는 release blocker다.

TF-06은 axe/semantic/label/keyboard/overflow/44px target/reduced-motion 자동 검증과 A11Y-01~06 수동 matrix를 분리한다. 수동 matrix는 각 ID별 browser·OS·screen reader/기기, 200/400% zoom·mobile keyboard/sticky action 절차, 기대 발표/초점, timestamped capture/recording 및 Reviewer handoff 위치를 남긴다. screen reader/live-region, touch drag/pan, destructive dialog 이해도는 자동 통과로 대체하지 않는다.

배포는 immutable Web/API image를 build하고 SBOM/commit/migration hash를 artifact에 남긴다. DB migration은 advisory lock·checksum ledger·single one-shot job identity로 실행하며 transactional DDL 기본과 `CREATE INDEX CONCURRENTLY` 같은 예외 migration을 분리한다. expand/backfill/validate/contract 및 old/new compatibility matrix를 확인하고 production down migration으로 Snapshot/audit를 drop하지 않는다. API health는 process readiness와 dependency 상태를 구분하며 Redis 장애는 계약 대상 command만 fail-closed한다.

## 7. 환경과 비밀값

- local: `infra/compose`의 PostgreSQL/Redis, `.env.example`, seeded non-sensitive fixture, migration/reset helper.
- preview: ephemeral DB 또는 namespace, synthetic data만 사용하며 anonymous challenge는 test issuer로 교체한다.
- production: TF-08 topology decision 전에는 deploy/release가 blocked다. 승인된 topology는 same-origin edge route/TLS, trusted proxy CIDR·hop, raw-IP access log 금지, secret rotation, PostgreSQL pool/PITR, Redis single-primary 또는 cluster key-slot, migration job identity를 명시한다. credential와 HMAC master key는 secret manager에서 주입하며 raw IP/token/session/user content는 telemetry label에 금지한다.
- required runbook: OIDC redirect/key rotation, challenge issuer/JWKS outage, trusted proxy CIDR change, Redis outage, cache purge, DB backup/restore, migration rollback.

## 8. feasibility review에서 확인할 사항

Frontend는 Vite/SVG editor가 320px·keyboard/touch·live-region·F4 comparison 표를 UX 명세대로 제공할 수 있는지, shared contract import가 bundle/browser 경계를 넘지 않는지 확인한다. Backend는 Fastify/TypeBox/pg+Kysely가 deferred guard/partial index/transaction fault test와 OIDC/CSRF/challenge verifier를 직접 구현할 수 있는지 확인한다.

Frontend·Backend 재검토, Reviewer의 Blocker/Major 0 판정, 그리고 동일 Gmail thread의 사용자 명시 승인까지 끝나 `TASK-004`가 `done`이 되기 전에는 root/package manifest·`pnpm-lock.yaml`·CI/infra·migration·shared package·provider account/secret·제품 코드를 생성하거나 수정하지 않는다. provider/vendor·library patch version 또는 API/도메인 계약 변경은 별도 DEC·Reviewer·사용자 승인 절차를 따른다.
