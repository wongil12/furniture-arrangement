# Reviewer report

- Reviewer: Reviewer
- Reviewed at: 2026-08-10
- Verdict: Changes requested
- Finding count: Blocker 0 / Major 4 / Minor 1 / Suggestion 0

## Findings

### `TF04-MAJ-01` — PostgreSQL consumer·원자성 구현과 수용 증거가 없다

- **Severity:** Major
- **Evidence:** TASK의 schema-consuming acceptance 항목이 아직 미완료이고 `artifacts/POSTGRES_CONSUMER_GATE.md`와 `TF04_VERIFICATION.md`도 live consumer를 `NOT RUN`으로 기록한다. 소스에서 PostgreSQL 구현은 `auth/postgres.ts`의 session/OIDC/grant adapter 세 개뿐이며 Feedback, withdrawal/takedown/report, report status, audit, anonymous claim, idempotency와 ops query는 production PostgreSQL adapter가 없고 `Memory*` test adapter만 있다. `migration-readiness.test.ts:17-20`은 SQL 문자열의 table/grant marker만 검사하며 adapter를 실행하지 않는다. 더 나아가 `feedback/service.ts:102-133`은 domain transaction을 `IdempotencyExecutor.run()` 안의 별도 callback으로 완료하고, 현재 실행기는 `safety/idempotency.ts:130-147`에서 callback 종료 후 result를 별도 저장한다. 이 구성은 실제 PostgreSQL의 domain/event/audit/idempotency 단일 transaction을 증명하지 못한다.
- **Reproduction:** 제출 build를 사용해 `IdempotencyExecutor.run()`이 `command.execute()` 직후 저장 실패를 던지도록 하면 `FeedbackService.updateStatus()`는 오류를 반환하지만 state는 `PLANNED/revision 1`, event는 1건으로 남고 멱등 성공 record는 없다. 동일 command 재시도가 중복 side effect 또는 revision conflict로 수렴한다. 또한 repository에 Docker/Podman/`psql`이 없어 exact PostgreSQL 18.4 consumer는 실행할 수 없었고, TASK-015 required executable은 migration/ACL fixture이지 TF-04 adapter consumer가 아니다.
- **Expected:** TASK-015의 exact schema와 `furniture_app` role을 사용하는 production PostgreSQL adapter/composition이 session/OIDC/grant, Feedback/Report UPDATE, visibility, audit/event, anonymous claim, idempotency result를 소비해야 한다. domain mutation·event/audit·idempotency result는 하나의 PostgreSQL transaction에서 rollback/race/fault를 통과하고 exact PG18.4 required/fail-closed 증거를 남겨야 한다.
- **Owner:** Backend Developer
- **Resolution:** Open

### `TF04-MAJ-02` — 만료·회수된 session이 회전/인증될 수 있다

- **Severity:** Major
- **Evidence:** `auth/session.ts:179-193` 회전 경로는 absolute expiry만 검사하고 `idleExpiresAtMs`를 검사하지 않는다. 또한 `authenticate()`는 `session.ts:143-176`에서 row를 한 번 읽은 뒤 grant 조회 중 발생한 revoke/rotate를 재확인하지 않고, PostgreSQL `touch()`의 conditional UPDATE row count도 확인하지 않은 채 principal을 반환한다.
- **Reproduction:** idle TTL 100 ms, absolute TTL 1,000 ms로 session을 발급하고 clock 101 ms에 `rotate(oldToken)`을 호출하면 `AUTHENTICATION_REQUIRED`가 아닌 신규 session이 발급됐다. 별도 race adapter에서 `findBySessionHash()` 후 grant load 중 동일 row를 revoke하면 `revokedAtMs=100`인데도 `authenticate()`는 `AUTHENTICATED` principal을 반환했다.
- **Expected:** idle 또는 absolute 만료, revoke, rotate 상태에서는 회전·인증을 모두 401로 거절한다. 최종 active predicate를 conditional DB operation/row-count 또는 동등한 원자 경계로 재확인해 logout/revoke 완료 뒤 principal이 나오지 않아야 한다.
- **Owner:** Backend Developer
- **Resolution:** Open

### `TF04-MAJ-03` — 잘못된 challenge 서명을 403이 아닌 503으로 분류한다

- **Severity:** Major
- **Evidence:** `safety/challenge.ts:35-45`는 `gateway.verifySignature()`의 모든 throw를 `503 SAFETY_DEPENDENCY_UNAVAILABLE`로 변환한다. 현재 테스트는 검증기가 claims를 반환한 뒤 issuer/audience/action/jti가 틀린 경우만 403으로 확인하고, 실제 잘못된 JWT/challenge 서명으로 검증기가 throw하는 경우를 다루지 않는다.
- **Reproduction:** `ChallengeGateway.verifySignature()`가 `Error("invalid signature")`를 던지도록 하고 `verifyStructure("bad-signature-token")`을 호출하면 `{status:503, code:"SAFETY_DEPENDENCY_UNAVAILABLE"}`가 반환됐다.
- **Expected:** 서명/issuer/audience/action/expiry/jti 검증 실패는 PROXY-14와 안전 API 계약대로 403 `CHALLENGE_INVALID`(또는 token 부재시 `CHALLENGE_REQUIRED`)이고 quota를 소비하지 않아야 한다. JWKS/network/provider outage만 503이 되도록 gateway error를 typed 분리해야 한다.
- **Owner:** Backend Developer
- **Resolution:** Open

### `TF04-MAJ-04` — 41개 테스트가 필수 catalog 전체를 증명한다는 매핑이 과대하다

- **Severity:** Major
- **Evidence:** `TF04_VERIFICATION.md`는 AUTH-01~12, FDBK-01~18, SAFE-01~32, PROXY-01~21, IDEM-01~10, OBS-01~08 전체를 5 files/41 tests에 매핑하지만, 실제 테스트는 여러 ID를 하나의 광범위 제목으로만 표시하고 해당 입력/결과를 실행하지 않는다. 대표적으로 `safety.test.ts:192-224`는 SAFE-12~16·PROXY-14~21을 표방하지만 authenticated report 6번째와 report store 장애만 검증한다. Comment 11번째/Proposal 6번째 및 해당 rate-store 장애 격리(SAFE-12/16), anonymous report 4번째(SAFE-13), report↔target 회수 race(SAFE-08), UTC day 경계 current/previous bucket 합산 우회 방지(PROXY-16), analytics/outbox 실패 격리(OBS-08)는 실행 증거가 없다. `quota.ts:11-15`에 rule 상수만 있고 Comment/Proposal consumer 연결 증거도 없다.
- **Reproduction:** `rg '^\\s*it\\('` 및 각 test body를 `docs/api/TEST_CONTRACT.md` 10·11·15·16절과 대조했다. `rg 'quota\\.reserve|QuotaService' apps/api/src`에서 production command 호출은 ReportService의 auth/anonymous report 두 경로뿐이며 Comment/Proposal 경로에는 없다.
- **Expected:** 각 필수 ID가 exact input, 상태/side effect, fault/race 결과에 매핑되고 스킵/누락 없이 재현돼야 한다. Comment/Proposal quota는 TASK-011 consumer와 단일 소유권을 조정해 실제 command 경계에 연결하고 장애 격리를 증명해야 한다.
- **Owner:** Backend Developer; TASK-011 소유 조정은 Planner
- **Resolution:** Open

### `TF04-MIN-01` — 검증 artifact의 regression 수와 schema gate 상태가 최신이 아니다

- **Severity:** Minor
- **Evidence:** 제출 artifact는 regression을 4 files/36 tests로 기록하지만 최신 TASK-015 정적 fixture 추가 후 독립 실행 결과는 4 files/37 tests였다. `POSTGRES_CONSUMER_GATE.md`는 TASK-015를 아직 `agent_review`로 표시하지만 DEC-012 정합화 후 TASK-015는 `Approved`/`done`이다.
- **Reproduction:** 제출 regression 명령을 동일하게 재실행하면 `4 passed / 37 passed`를 반환한다.
- **Expected:** remediation 후 실제 명령·test count·TASK-015 상태·PG consumer 결과를 artifact에 동기화한다.
- **Owner:** Backend Developer
- **Resolution:** Open

## Verification performed

- Root `AGENTS.md`, Reviewer role config, shared session/brief/status/decisions, TASK-003/004 approved contracts and handoffs, TASK-012/015 TASK/REVIEW/HANDOFF/artifacts, actual source/diff를 검토했다.
- `./node_modules/.bin/tsc --project apps/api/src/ops/tsconfig.tf04.json --noEmit` — PASS, 0 diagnostics.
- `./node_modules/.bin/tsc --project apps/api/src/ops/tsconfig.build.tf04.json --outDir /private/tmp/furniture-tf04-review.Bu4K7o` — PASS, 24 modules / 72 JS-map-declaration artifacts.
- TF-04 Vitest — PASS, 5 files / 41 tests.
- contracts/domain/DB static regression — PASS, 4 files / 37 tests(제출 artifact의 36에서 TASK-015 테스트 1건 추가).
- `git diff --check` — PASS.
- dependency audit: TF-04 production source는 Node 24 built-ins과 local module만 import하며 신규 package dependency request가 없다. `DEPENDENCY_REQUEST.md`의 `build:tf04`/`test:tf04`/`typecheck:tf04` exact leaf script는 현재 TASK-013 single-writer manifest diff와 일치한다. TASK-012가 manifest/lock을 소유했다는 증거는 없다.
- host에 Docker/Podman/`psql`이 없어 exact PostgreSQL 18.4 TF-04 consumer는 NOT RUN이다. 이는 PASS로 처리하지 않았다.

## Residual risks

- provider/region/topology/secret, production trusted-proxy wiring, load/backup/restore/runbook은 승인된 TF-08 후속 범위다. 이 미완료만으로 TASK-012 finding을 추가하지 않았다.
- OQ-05 destructive Audit/Report cleanup은 비활성이 유지되고 `infra/ops/` 참조 access-log에 raw IP/header/body 필드가 없음을 확인했다.
- 현재 4개 Major가 해소되기 전 TASK-013의 TF-04 completion 소비와 TASK-014 착수는 차단한다. TASK-013은 직렬 manifest/script checkpoint 준비를 할 수 있지만 TASK-012를 approved dependency로 취급하면 안 된다.

## Approval checklist

- [x] Blocker 없음
- [ ] Major 없음
- [ ] 수용 기준 충족
- [x] 잔여 위험과 승인 범위 명시

Blocker는 없지만 Major 4건이 남아 verdict는 **Changes requested**다. Reviewer는 제품 code, migration, manifest/lock, CI, `docs/`, Figma를 수정하지 않았다.
