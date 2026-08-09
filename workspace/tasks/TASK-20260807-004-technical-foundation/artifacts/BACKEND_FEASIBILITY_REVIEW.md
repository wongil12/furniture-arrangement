# Backend feasibility review

- Task: `TASK-20260807-004-technical-foundation`
- Reviewer role: Backend Developer
- Reviewed at: 2026-08-07
- Review target: `TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`
- Initial verdict: **Conditionally feasible — changes requested**
- Initial finding count: Blocker 0 / Major 7 / Minor 4
- Re-review verdict: **Ready for Reviewer**
- Re-review residual count: Blocker 0 / Major 0 / Minor 0
- Constraint: Planner 산출물과 승인된 `docs/` 계약은 수정하지 않았고 제품 코드·인프라를 생성하지 않았다.

## 1. 결론

Node.js 24 LTS, Fastify 5 계열의 JSON Schema/TypeBox, `pg`+Kysely, 관리형 PostgreSQL, Redis 호환 단기 store와 container 배포 조합은 P0을 구현할 수 있다. PostgreSQL은 deferred constraint trigger·partial index·row lock을 제공하고 Fastify는 공식 TypeBox type provider를 제공하므로 도구 자체의 Blocker는 없다.

아래 Major/Minor는 최초 초안에 대한 finding 원본이다. Planner 반영본의 해결 여부는 8절 재검토 결과가 최종 판정이며, 최초 finding의 근거와 완료 조건은 추적을 위해 보존한다.

## 2. Major findings

### BEF-MAJ-01 — Redis quota와 PostgreSQL command를 하나의 transaction처럼 취급해 실패 시 멱등·quota 계약이 깨진다

- 근거: `TECHNICAL_FOUNDATION.md` 75행은 domain/idempotency/event/audit의 PostgreSQL 원자성을 올바르게 요구하지만 84행은 Redis에 있는 `quota reservation`까지 Comment/Proposal transaction에 포함한다. 31·93·111행은 anonymous single-use도 Redis에 두고 Report 생성 transaction은 80~88행 표에서 빠져 있다.
- 위험: Redis quota 성공 뒤 DB rollback, single-use claim 성공 뒤 DB timeout, DB commit 뒤 Redis 응답 유실 시 같은 key 재시도가 이중 quota를 쓰거나 `CHALLENGE_ALREADY_USED`로 막힐 수 있다. Redis와 PostgreSQL에는 공통 commit이 없다.
- 필요한 변경:
  1. quota는 PostgreSQL transaction 밖의 선행 단계로 정의한다. `(scope, operation, Idempotency-Key)`별 원자 reservation을 Redis Function/Lua로 만들고 같은 key/hash retry는 counter를 다시 증가시키지 않는다. 이후 422여도 reservation은 유지한다는 승인 계약을 보존한다.
  2. anonymous single-use는 권고상 PostgreSQL의 hashed challenge claim unique row를 Report/idempotency/audit와 같은 transaction에서 생성한다. Redis를 유지하려면 PENDING lease, 동일 key/hash 재진입, compare-and-delete 복구, DB commit 뒤 응답 유실을 포함한 명시적 recovery protocol이 필요하다.
  3. `createReport`를 transaction 표에 추가하고 target effective-public 재확인, Report OPEN/revision 0, `REPORT_CREATED` audit, challenge claim, idempotency result를 원자 범위로 둔다.
- 완료 증거: Redis 성공→DB fault, DB commit→응답 fault, 동시 같은 key 20건, 같은 jti 다른 key, Redis restart를 포함한 SAFE/PROXY/IDEM fault test에서 Report/audit 한 건, quota 한 reservation, 재시도 가능성이 증명된다.

### BEF-MAJ-02 — anonymous issuer/jti 저장·scope 표현이 승인 계약과 다르다

- 근거: 93행은 exact prefix 없이 `SHA-256(issuer + NUL + jti)`만 scope로 적고, 111행은 Redis에 raw `(issuer,jti)` marker를 보관한다고 적는다. 승인 API/Domain 계약은 `anon-challenge:{SHA256(issuer + NUL + jti)}`와 raw jti/token 비저장을 요구한다.
- 위험: raw jti가 DB/cache dump·운영 도구·telemetry에 노출되고, scope codec이 API idempotency record와 달라질 수 있다.
- 필요한 변경: allowlisted issuer 문자열을 canonical input으로 사용해 exact scope를 만들고 single-use key에는 `(issuer, SHA256(jti))` 또는 전체 scope digest만 둔다. signature/issuer/audience/action/jti 형식까지만 검증한 뒤 기존 idempotency result를 먼저 조회하고, 새 command에만 expiry/single-use/quota를 적용하는 순서를 명시한다. JWKS cache/rotation, unknown `kid`, clock skew, issuer outage는 fail closed하고 token/jti를 log하지 않는다.
- 완료 증거: PROXY-14~21과 scope golden vector, 서로 다른 issuer의 같은 jti, missing/duplicate jti, expiry 뒤 exact replay, log/cache dump redaction 시험.

### BEF-MAJ-03 — OIDC session store와 CSRF token 전달 수명주기가 결정되지 않았다

- 근거: 105~107행은 opaque cookie와 session-bound CSRF header를 선택하지만 session 저장소·TTL·회전·logout/revocation·장애 의미, SPA가 CSRF token을 얻는 방법을 정의하지 않는다. 31행의 Redis 장애 설명에도 session dependency가 없다.
- 위험: session store 장애를 401로 오판해 로그인 루프를 만들거나, login/권한 변경 뒤 session fixation·stale role이 남고, CSRF token acquisition을 위해 승인되지 않은 endpoint를 임의 추가할 수 있다.
- 필요한 변경:
  1. PostgreSQL 또는 Redis 중 session store를 선택하고 hash column, absolute/idle TTL, login·privilege-change rotation, logout/revocation, concurrent session 정책과 store outage의 503/public GET 격리를 정한다.
  2. OIDC에는 exact redirect allowlist, PKCE S256, transaction-bound state/nonce, issuer/audience/signature/exp/nonce 검증, callback replay 방지와 same-origin `returnTo` allowlist를 포함한다. MODERATOR/AUDITOR role은 임의 IdP claim이 아니라 승인된 내부 grant source에서 읽는다.
  3. static SPA에서 session-bound CSRF token을 전달하는 구체 경로를 정한다. 새 bootstrap/CSRF endpoint가 필요하면 구현 전에 API 계약 변경 절차를 거치고, readable signed cookie를 택하면 session binding·rotation·XSS 경계를 명시한다.
- 완료 증거: session fixation, state/nonce mismatch, callback replay, stale role, CSRF missing/cross-session, store outage, logout/revocation과 401/403/503 UI contract test.

### BEF-MAJ-04 — 핵심 safety polymorphic reference와 제한 audit 접근의 물리 schema 전략이 없다

- 근거: 73행은 PostgreSQL을 마지막 방어선이라 하지만 `AuthorWithdrawalFact`/`ModerationTakedownFact`의 Post 또는 Feedback target, Report의 POST/COMMENT/PROPOSAL target, ACTIONED의 takedown audit target 일치와 restricted `reasonNote`를 어떤 FK/check/trigger/role로 강제할지 없다.
- 위험: 존재하지 않거나 다른 target의 safety fact/report/audit link가 삽입되고, 일반 application/ops query가 author reasonNote를 읽을 수 있다. 이는 public visibility와 ACTIONED 판정을 훼손한다.
- 필요한 변경: TF-02 완료 조건에 physical invariant inventory를 추가한다. 대상별 FK column+XOR check 또는 subtype table/constraint trigger 중 하나를 선택하고, linked takedown audit의 action/target 일치를 deferred guard로 검사한다. migration role, application write role, ops read role, AUDITOR restricted role을 분리하고 Snapshot/audit UPDATE·DELETE 권한 제거 및 reasonNote projection 제한을 migration test로 증명한다.
- 완료 증거: invalid polymorphic target, cross-target ACTIONED link, subtype 누락/중복, application Audit UPDATE/DELETE/reasonNote SELECT 거절과 authorized AUDITOR read 시험.

### BEF-MAJ-05 — lock ordering·timeout·bounded retry가 빠져 경쟁 계약을 재현할 수 없다

- 근거: 76·80~87행은 조건부 update와 row lock만 말한다. 승인 Domain 계약은 serialization/deadlock을 최대 2회 bounded retry한 뒤 안전한 409/503으로 수렴시키며, withdrawal/takedown/report/status 경쟁을 원자 처리해야 한다.
- 위험: Post→Feedback과 Feedback→Post처럼 command마다 lock 순서가 달라지면 deadlock이 반복되고, transaction 안에서 Redis/OIDC/JWKS를 기다리면 lock과 pool이 고갈된다.
- 필요한 변경: command별 고정 lock order를 `Post → Feedback/Report → safety fact/event/audit → idempotency result`처럼 하나로 정하고 실제 schema에 맞춰 문서화한다. 외부 dependency 호출은 DB transaction 전에 끝내며 `lock_timeout`, `statement_timeout`, transaction timeout을 둔다. SQLSTATE `40001`/`40P01`만 동일 command/hash 안에서 최대 2회 retry하고, constraint/권한 오류는 retry하지 않는다.
- 완료 증거: publish unique race, Feedback↔withdraw, report claim, takedown↔withdraw를 반대 순서로 병렬 실행한 DB integration test와 pool/lock wait 관측 증거.

### BEF-MAJ-06 — TF-07 소유권이 Backend 운영 파일·증거와 충돌한다

- 근거: `IMPLEMENTATION_TASK_MAP.md` 24행에서 Backend가 `scripts/`와 CI를 소유하지만 30행에서 Frontend가 다시 `scripts/verify-*`, performance, backup/restore, migration/rollback과 release evidence를 소유한다. 32행의 overlap 해소 규칙은 이 충돌을 다루지 않는다.
- 위험: AGENTS.md의 단일 파일 소유권을 위반하고, DB backup/restore·migration·k6·deploy 증거가 Frontend 태스크의 비전문/교차 소유 영역이 된다.
- 필요한 변경: TF-07을 최소 둘로 분리한다. Frontend는 `tests/e2e/`와 accessibility/browser evidence, Backend는 `tests/performance/`, migration/backup/restore, deploy smoke와 Backend-owned verify scripts/workflow를 소유한다. 공통 release gate는 Reviewer가 두 artifact를 소비하며 같은 파일을 동시에 수정하지 않도록 선행 관계를 둔다.
- 완료 증거: 모든 root/scripts/workflow/test directory가 task별 단일 owner와 predecessor를 가지며, Backend operational test failure가 release를 차단한다.

### BEF-MAJ-07 — production topology와 provider decision gate가 구현 맵에 없다

- 근거: 35·127~134행은 provider-agnostic container/static/managed services를 권고하지만 same-origin edge routing, trusted proxy CIDR/hop, raw client IP access log, secret manager, region, PostgreSQL backup/PITR, Redis topology, migration job identity를 확정할 후속 태스크가 없다. Task map은 TF-07에서 바로 release evidence로 간다.
- 위험: anonymous IP HMAC의 신뢰 경계가 배포 뒤에야 결정되고, Redis cluster multi-key 제한이나 access log의 raw IP 보존이 승인 안전 계약을 위반할 수 있다.
- 필요한 변경: TF-06/07 전에 Backend-owned production topology/ADR 태스크를 추가한다. provider/region은 사용자 비용 승인과 별개로도 same-origin route, TLS, trusted proxy chain, raw-IP log policy, secret rotation, DB connection/pool/PITR, Redis single-primary 또는 cluster key-slot 전략, migration one-shot identity와 rollback 순서를 확정해야 한다. provider 미선택이면 production deploy/release는 명시적으로 blocked 상태여야 한다.
- 완료 증거: synthetic preview와 production-like staging에서 proxy spoof, raw-IP log inspection, Redis failure isolation, backup restore, migration/API rollback, static SPA fallback/API no-store smoke test.

## 3. Minor findings

### BEF-MIN-01 — `packages/contracts`의 “의존 없음”과 TypeBox schema source가 충돌한다

52~54·67행은 contracts가 의존이 없다고 하지만 TypeBox를 runtime schema source로 쓰면 `typebox` dependency가 생긴다. JSON Schema plain-data source+generated TypeScript를 택하거나 TypeBox를 허용 dependency로 명시하고 browser entrypoint가 Fastify/compiler를 export하지 않게 조건부 exports와 bundle test를 둬야 한다.

### BEF-MIN-02 — PostgreSQL Draft list snapshot의 운영 규칙이 부족하다

97~99행 선택은 owner당 최대 100 Draft에서 타당하지만 인증 GET이 header/member write를 만들므로 snapshot 생성 transaction, owner/filter binding, 15분 cleanup, 중복 refresh abuse limit, signing key current/previous rotation, primary DB routing과 query index를 TF-03 완료 조건에 추가해야 한다. cursor decode failure는 내용 차이 없는 400이어야 한다.

### BEF-MIN-03 — Node 외 주요 component version/compatibility matrix가 없다

Node 24 LTS 선택은 현재 공식 release 상태와 맞고 Fastify 공식 문서는 TypeBox provider를 지원한다. 다만 TF-01에서 Fastify/TypeBox/pg/Kysely/PostgreSQL/Redis/Testcontainers/Playwright의 exact version과 Node 24 compatibility를 lockfile·container digest로 고정하고 update cadence/EOL gate를 기록해야 한다.

### BEF-MIN-04 — migration runner의 동시 실행·checksum·non-transactional DDL 정책이 없다

127행의 expand/backfill/contract 순서는 적절하다. 여기에 단일 advisory lock, 적용 migration checksum table, 한 번에 하나의 migration job, transactional DDL 기본, `CREATE INDEX CONCURRENTLY` 같은 예외 migration 분리, old/new application compatibility matrix와 실패 재실행 기준을 TF-02/production topology 완료 조건에 넣어야 한다.

## 4. Positive feasibility

- PostgreSQL constraint trigger는 deferrable/initially deferred를 지원하므로 Feedback exact subtype과 commit-time guard를 구현할 수 있다.
- PostgreSQL partial index와 row-level locking은 effective-public query와 revision/claim 경쟁을 구현하기에 적합하다.
- Fastify의 공식 Type Provider는 TypeBox/JSON Schema 기반 request·response schema와 handler type 연결을 지원한다.
- Node.js 24는 검토일 기준 LTS이며 production LTS 원칙에 맞다.
- OQ-05 결정 전 Audit/Report cleanup 비활성, R3/R4 제외, shared package Backend 단일 소유 원칙은 승인 경계를 보존한다.

## 5. 최초 구현 전 필수 gate

아래 1~2는 Planner 반영본과 8절 Backend 재검토로 충족됐다. Reviewer/사용자 승인 및 TASK-002 등 별도 프로젝트 gate는 유지된다.

1. [충족] Planner가 BEF-MAJ-01~07을 `TECHNICAL_FOUNDATION.md`와 `IMPLEMENTATION_TASK_MAP.md`에 반영한다.
2. [충족] Backend 재검토에서 Blocker/Major 0을 확인한다.
3. Reviewer가 Frontend/Backend feasibility 결과와 승인 docs의 drift가 없음을 확인한다.
4. 그 전에는 TF-01 workspace/infra, provider account, secret, migration 또는 shared package를 생성하지 않는다.

## 6. 공식 기술 근거

- Node.js release status: <https://nodejs.org/en/about/previous-releases>
- Fastify Type Providers: <https://fastify.dev/docs/latest/Reference/Type-Providers/>
- PostgreSQL constraint trigger: <https://www.postgresql.org/docs/current/sql-createtrigger.html>
- PostgreSQL lock/deadlock guidance: <https://www.postgresql.org/docs/current/explicit-locking.html>
- PostgreSQL SQLSTATE codes: <https://www.postgresql.org/docs/current/errcodes-appendix.html>
- Redis scripting atomicity and cluster multi-key limits: <https://redis.io/docs/latest/develop/programmability/>, <https://redis.io/docs/latest/develop/using-commands/multi-key-operations/>
- OAuth 2.0 Security BCP: <https://www.rfc-editor.org/rfc/rfc9700.html>
- OpenID Connect Core validation: <https://openid.net/specs/openid-connect-core-1_0.html>

## 7. Verification performed

- AGENTS.md, shared session/brief/status/DEC-002~009, approved `docs/architecture/*`와 `docs/api/*`, TASK-004 scope/handoff를 읽었다.
- Planner 초안의 DB/transaction/revision/idempotency/cursor/audit-report/auth-CSRF/issuer-jti/migration/testing/deploy 주장을 승인 계약과 교차 대조했다.
- 현재 공식 Node/Fastify/PostgreSQL/Redis/OAuth/OIDC 문서로 도구 지원과 주요 제약을 확인했다.
- 소유 파일 `BACKEND_FEASIBILITY_REVIEW.md`만 생성했다. Planner 문서, TASK/HANDOFFS/INDEX/STATUS, 제품 코드, shared/docs/DECISIONS, Gmail/Figma는 변경하지 않았다.

## 8. Planner 반영본 재검토

- Re-reviewed at: 2026-08-07
- Target: `TECHNICAL_FOUNDATION.md` feasibility 반영본, `IMPLEMENTATION_TASK_MAP.md`, `HANDOFFS.md` 해결 추적
- R1 verdict: **Ready for Reviewer — Blocker 0 / Major 0 / Minor 2**

### 8.1 기존 finding 해결 상태

| Finding | 상태 | 재검토 근거 |
|---|---|---|
| BEF-MAJ-01 Redis↔PostgreSQL 경계 | Resolved | Redis를 key/hash 기반 quota reservation으로 한정하고 transaction 전에 실행한다. hashed challenge claim·Report OPEN/0·audit·idempotency는 PostgreSQL 한 transaction이며 Report 생성 경계와 fault/restart/동시 시험이 추가됐다. |
| BEF-MAJ-02 issuer/jti | Resolved | exact `anon-challenge:{SHA256(issuer + NUL + jti)}`, PostgreSQL `(issuer,SHA256(jti))` unique claim, raw token/jti 비저장과 replay-first/JWKS fail-closed 순서가 명시됐다. |
| BEF-MAJ-03 session/CSRF | Resolved | PostgreSQL hashed session, idle/absolute expiry, grant version, rotation/revoke/logout, dependency 503, OIDC PKCE S256·state/nonce·callback/returnTo와 session-bound readable CSRF cookie/header가 TF-04 완료 조건까지 추적된다. |
| BEF-MAJ-04 safety DB guard | Resolved | type별 FK+XOR 또는 subtype, ACTIONED target/action 일치 deferred guard, application/AUDITOR DB role과 restricted reasonNote migration test가 TF-02에 포함됐다. |
| BEF-MAJ-05 lock/retry | Resolved | 외부 호출은 transaction 전에 끝내고 command별 lock order, lock/statement/transaction timeout, SQLSTATE `40001`/`40P01` 최대 2회 retry와 race test를 TF-03/04가 소유한다. |
| BEF-MAJ-06 파일 소유권 | Resolved | TF-07은 Frontend `tests/e2e`, TF-08은 Backend `tests/performance`·`scripts/verify-*`·production infra/release workflow로 분리됐고 TF-01→08 handoff가 명시됐다. |
| BEF-MAJ-07 production topology | Resolved | Backend TF-08과 production release block이 추가됐다. same-origin/TLS/proxy/raw-IP log/secret/DB pool·PITR/Redis topology/migration identity와 staging evidence가 완료 조건이다. |
| BEF-MIN-01 contracts dependency | Resolved | browser/server/test conditional export와 TypeBox runtime dependency, browser bundle audit가 확정됐다. |
| BEF-MIN-02 cursor 운영 | Resolved | PostgreSQL header/member transaction, owner/filter/expiry, abuse limit, signing key rotation, primary routing/index/cleanup과 동일 400이 TF-03에 포함됐다. |
| BEF-MIN-03 version matrix | Resolved | TF-01이 주요 tool·DB·browser·container exact version/digest와 EOL gate를 고정한다. |
| BEF-MIN-04 migration runner | Resolved | advisory lock, checksum ledger, one-shot identity, transactional/non-transactional DDL 분리와 compatibility matrix가 TF-02/08에 포함됐다. |

### 8.2 R1 잔여 Minor (R2 반영본에서 해결)

#### BEF-R2-MIN-01 — challenge claim expiry와 request-hash 제외 규칙을 구현 checklist에 명시할 필요가 있다

반영본은 hashed claim과 raw token 비저장을 올바르게 정했지만 claim row의 `expiresAt >= idempotency.expiresAt` 및 anonymous `requestHash`에서 raw `challengeToken`을 제외하고 검증된 issuer+jti scope를 사용하는 규칙을 한 문장으로 확정하면 승인 API 1.4와 drift를 더 직접 방지할 수 있다. 이는 승인 docs가 이미 요구하는 구현 세부 보강이며 Major는 아니다. TF-04 contract test에 만료 경계와 동일 payload/다른 token serialization golden을 포함한다.

#### BEF-R2-MIN-02 — TF-08 operational evidence는 TF-03도 완료 선행으로 가져야 한다

현재 TF-08 선행은 TF-01·TF-04·provider/region decision이다. PERF-01~06과 Draft/publish/public/Proposal rollback smoke에는 TF-03 endpoint가 필요하므로 topology 설계는 먼저 시작할 수 있어도 operational evidence 완료는 TF-03 완료에 의존한다고 태스크 생성 시 명시해야 한다. 파일 소유권과 release block은 이미 올바르므로 Major는 아니다.

### 8.3 R1 Backend gate (R2 반영 전)

- 기술 선택과 구현 경계는 승인된 Domain/API/Auth/Safety/Test 계약을 약화하지 않고 구현 가능하다.
- 기존 BEF-MAJ-01~07은 모두 닫혔으며 TF-01 착수에 대한 Backend Blocker/Major는 없다.
- R1 시점에는 Reviewer가 Frontend 재검토 결과, TASK-002 Figma gate, 위 두 Minor의 구현 태스크 반영 여부를 함께 확인하도록 남겼다.
- 이 재검토에서도 Planner/TASK/HANDOFFS/INDEX/STATUS, 제품 코드, shared/docs/DECISIONS, Gmail/Figma는 수정하지 않았다.

## 9. R2 Minor 반영 재확인

- Re-reviewed at: 2026-08-07
- Target: `TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`, `TASK.md`, `HANDOFFS.md`
- Verdict: **Ready for Reviewer — Blocker 0 / Major 0 / Minor 0**

| Finding | 상태 | 재검토 근거 |
|---|---|---|
| BEF-R2-MIN-01 challenge claim expiry/request hash | Resolved | `TECHNICAL_FOUNDATION.md` 4.3과 TF-04 완료 조건이 challenge claim `expiresAt >= idempotency expiresAt`을 요구하고, anonymous `requestHash`를 검증된 scope와 token을 제외한 정규화 body로 계산하며 raw `challengeToken`을 제외한다고 명시한다. `HANDOFFS.md`에도 해결 상태가 추적된다. |
| BEF-R2-MIN-02 TF-08 선행 관계 | Resolved | task graph와 TF-08 row 모두 operational evidence 완료 선행에 TF-03을 포함하고, provider/region decision gate를 유지한다. `HANDOFFS.md`에도 해결 상태가 추적된다. |

### 9.1 최종 Backend gate

- BEF-MAJ-01~07, BEF-MIN-01~04, BEF-R2-MIN-01~02가 모두 해결됐다.
- Backend feasibility 최종 잔여 finding은 Blocker 0 / Major 0 / Minor 0이며 Reviewer 검토로 진행할 수 있다.
- 이번 확인에서도 소유 파일 `BACKEND_FEASIBILITY_REVIEW.md` 외 Planner/TASK/HANDOFFS/INDEX/STATUS, 제품 코드, shared/docs/DECISIONS, Gmail/Figma는 수정하지 않았다.
