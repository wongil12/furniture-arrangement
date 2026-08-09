# Handoffs

## 2026-08-07: Root → Planner

- Status: Draft
- Inputs: 승인된 product/architecture/api 문서와 DEC-002~009
- Changed artifacts: 태스크 골격
- Verification: TASK-003 사용자 승인 및 docs 승격 확인
- Known constraints: 제품 코드 구현 제외, OQ-05 cleanup 비활성, Figma blocker 별도
- Completion condition: 기술 기반·구현 태스크 맵 작성 후 역할별 feasibility review 준비
- Next action: Planner 초안 작성

## 2026-08-07: Planner → Frontend Developer (feasibility review)

- Status: Ready for review
- Inputs: 승인 `docs/product/*`, `docs/architecture/*`, `docs/api/*`, DEC-002~009; `artifacts/TECHNICAL_FOUNDATION.md`, `artifacts/IMPLEMENTATION_TASK_MAP.md`
- Changed artifacts: Planner가 기술 후보/권고, React/Vite/SVG editor 경계, package 의존 방향, CI/E2E 및 TF-01~07 파일 소유권을 작성했다. 제품 코드·UX/Figma·공유 package는 수정하지 않았다.
- Verification: F1~F5의 pointer/touch/keyboard·320px·comparison 표 요구와 `packages/ui/contracts/domain` 의존 금지를 대조했다.
- Known constraints: TASK-002 Figma blocker는 visual sign-off를 막지만 Web shell/API client 기반 착수와는 분리된다. API/도메인 계약 또는 provider 선택을 임의로 바꾸지 않는다.
- Completion condition: Frontend가 (1) Vite/SVG가 20가구/키보드·낭독기·touch 요구를 충족하는지, (2) contracts/domain import와 bundle boundary가 적절한지, (3) TF-05~07 파일 소유권·test tooling이 실행 가능한지 확인해 이 파일에 finding과 영향 범위를 남긴다.
- Next action: Blocker/Major가 없으면 Backend review와 함께 Reviewer에게 넘긴다.

## 2026-08-07: Planner → Backend Developer (feasibility review)

- Status: Ready for review
- Inputs: 승인 `docs/product/*`, `docs/architecture/*`, `docs/api/*`, DEC-002~009; `artifacts/TECHNICAL_FOUNDATION.md`, `artifacts/IMPLEMENTATION_TASK_MAP.md`
- Changed artifacts: Planner가 Fastify/TypeBox, `pg`+Kysely+versioned SQL migration, PostgreSQL/Redis, OIDC server session/CSRF, anonymous challenge, transaction/cursor/CI/deploy 권고와 TF-01~04 파일 소유권을 작성했다. 승인 계약은 수정하지 않았다.
- Verification: Draft publish, Feedback/Report 상태, immutable/deferred guard, 15분 cursor snapshot, trusted proxy/HMAC, OQ-05 cleanup off, TEST_CONTRACT의 transaction/security/load evidence에 대조했다.
- Known constraints: provider/vendor와 library patch version은 구현 전 review 대상이며 OQ-05는 미결정이다. SQL constraint가 추상화에서 표현되지 않으면 abstraction을 바꾸되 계약을 약화하지 않는다.
- Completion condition: Backend가 (1) Fastify/TypeBox/pg+Kysely로 DB constraint·fault/race 시험을 구현할 수 있는지, (2) Redis/DB cursor와 rate failure scope가 계약과 맞는지, (3) OIDC/CSRF/challenge adapter와 TF-01~04 ownership이 실현 가능한지 확인해 이 파일에 finding과 영향 범위를 남긴다.
- Next action: Blocker/Major가 없으면 Frontend review와 함께 Reviewer에게 넘긴다.

## 2026-08-07: Planner — feasibility finding 해결 추적

- Status: Changes incorporated; 재검토 필요
- Inputs: `artifacts/FRONTEND_FEASIBILITY_REVIEW.md` (Blocker 0/Major 5/Minor 2), `artifacts/BACKEND_FEASIBILITY_REVIEW.md` (Blocker 0/Major 7/Minor 4), 승인 `docs/*`와 DEC-002~009
- Changed artifacts: `TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`, `TASK.md`, 이 handoff. 제품 코드·공유 계약·승인 docs·Figma·Gmail은 변경하지 않았다.

| Finding | 반영 위치 | 해결 내용 / 재검토 기준 |
|---|---|---|
| FE-MAJ-01, BEF-MIN-01 | 기술 기반 3절, 작업 맵 TF-02/05 | browser/server/test conditional export, TypeBox 명시 runtime dependency, browser bundle audit 및 success/list/error/version runtime decode; malformed·unknown은 safe UI로 수렴 |
| FE-MAJ-02 | 기술 기반 3.1절, TF-05/06 | remote/local/transient state, immutable request snapshot, intent별 Idempotency-Key, 409 입력 보존·delete/undo·단일 geometry command path와 시험 조건 |
| FE-MAJ-03 | 기술 기반 6절, TF-06/07 | 자동 접근성 검사와 A11Y-01~06 수동 browser/OS/AT matrix·증거·Reviewer handoff, 1440/200%/400%/mobile keyboard 포함 |
| FE-MAJ-04 | 작업 맵 1·4절, TF-05/06 | TASK-002가 현재 Frontend 구현 전체를 block함을 명시. partial-start는 Designer·Planner·Reviewer handoff 전 불가, TF-06은 Figma core-frame/visual sign-off 없으면 blocked |
| FE-MAJ-05, BEF-MAJ-06 | 작업 맵 TF-07/08 및 소유권 규칙 | TF-07 Frontend browser/E2E와 TF-08 Backend performance/migration/backup/topology로 분리. `scripts/verify-*`·release workflow는 TF-08 단일 소유 |
| BEF-MAJ-01 | 기술 기반 2·4절, TF-04 | Redis는 `(scope,operation,key,hash)` quota reservation만 transaction 전 사용. hashed challenge claim·Report/audit/idempotency는 PostgreSQL 한 transaction; fault/restart/concurrent test 요구 |
| BEF-MAJ-02 | 기술 기반 4.3·5.2절, TF-04 | 정확한 `anon-challenge:{SHA256(issuer + NUL + jti)}` scope, `(issuer,SHA256(jti))` unique claim, raw jti/token 비저장, exact replay-first 순서/JWKS fail-closed |
| BEF-MAJ-03 | 기술 기반 5.1절, TF-04/05 | PostgreSQL hashed session TTL/rotation/revocation, OIDC PKCE state/nonce/returnTo/internal grant, session-bound readable CSRF cookie/header·outage 503 시험 |
| BEF-MAJ-04 | 기술 기반 4.1절, TF-02 | safety/report polymorphic FK/XOR 또는 subtype, ACTIONED target-matched deferred guard, application/AUDITOR role·restricted reasonNote migration test |
| BEF-MAJ-05 | 기술 기반 4.3절, TF-03/04 | 외부 호출 transaction 전, command lock order, timeout, `40001`/`40P01` 최대 2회 bounded retry와 race evidence |
| BEF-MAJ-07 | 기술 기반 7절, TF-08 | provider/region/topology decision gate: same-origin edge/TLS/proxy/raw-IP log/secret/DB PITR/Redis/migration identity; 미결정이면 production release blocked |
| FE-MIN-01/02, BEF-MIN-02/03/04 | 기술 기반 2·4.4·6절, TF-01~03/08 | exact tool/browser/container version pin, SPA fallback/API exclusion, cursor header/member 운영·key rotation, migration advisory lock/checksum/non-transactional DDL 분리를 완료 조건에 추가 |
| BEF-R2-MIN-01 | 기술 기반 4.3절, TF-04 | hashed challenge claim `expiresAt ≥ idempotency expiresAt`(최소 24시간), anonymous requestHash는 verified scope+정규화 body만 쓰며 raw `challengeToken` 제외 |
| BEF-R2-MIN-02 | 작업 맵 선행 흐름·TF-08 | TF-08 operational evidence 완료는 topology 설계와 별도로 TF-03 Draft/public endpoint 완료에도 의존하도록 명시 |

- Known constraints: 이 반영은 구현 방법과 게이트만 명료화하며 API endpoint/DTO/status/권한/보존 기간을 바꾸지 않는다. CSRF bootstrap endpoint 추가가 필요해지면 구현 전에 DEC/Reviewer 절차로 반환한다. OQ-05 cleanup은 계속 비활성이다.
- Completion condition: Frontend와 Backend가 위 row 및 두 산출물에서 각자 Major 0을 확인한다. 새 contract drift나 Figma 부분 착수 권한은 발견 시 Planner/Designer/Reviewer로 반환한다.

## 2026-08-07: Planner → Frontend Developer / Backend Developer (재검토)

- Status: Ready for review
- Inputs: 반영본 `TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`, 위 해결 추적과 각 feasibility review
- Verification requested: Frontend는 FE-MAJ-01~05 및 Minor가 browser/runtime decoder·state/idempotency·manual a11y·Figma gate·TF-07 분리에 실제로 추적되는지 확인한다. Backend는 BEF-MAJ-01~07 및 Minor가 Redis/PostgreSQL failure boundary·exact issuer/jti·session/CSRF·safety schema·lock/retry·TF-08 topology에 추적되는지 확인한다.
- Known constraints: 구현·provider account·secret·migration·Figma write는 권한 범위 밖이다. TASK-002 Figma blocker는 이 태스크가 해제하지 않는다.
- Completion condition: 각 역할이 자신의 review artifact에 재검토 verdict와 잔여 Blocker/Major 수를 기록한다. 둘 다 Major 0이면 Reviewer에게 handoff한다.
- Next action: Frontend와 Backend 재검토.

## 2026-08-07: Frontend·Backend → Planner (최종 feasibility)

- Status: Passed / Ready for Reviewer
- Inputs: Planner feasibility 반영본과 R2 Minor 반영본
- Verification: Frontend는 Blocker 0/Major 0/Minor 0, Backend는 Blocker 0/Major 0/Minor 0을 각 review artifact에 기록했다.
- Known constraints: 이 판정은 기술 가능성만 확인한다. Reviewer 판정 및 Gmail 사용자 승인을 구현 착수 권한으로 대체하지 않는다. TASK-002 Figma blocker·OQ-05는 유지한다.
- Completion condition: Planner가 Reviewer finding을 반영해 Reviewer 재검토를 요청한다.
- Next action: Planner → Reviewer.

## 2026-08-07: Planner — Reviewer finding 해결 추적

- Status: Changes incorporated; Reviewer 재검토 대기
- Inputs: `REVIEW.md` (Blocker 0/Major 3/Minor 2/Suggestion 1), 승인 문서, final FE/BE feasibility review
- Changed artifacts: `TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`, `TASK.md`, 이 handoff. 제품 코드·공유 계약·승인 docs·Figma·Gmail은 변경하지 않았다.

| Finding | 반영 위치 | 해결 내용 / 재검토 기준 |
|---|---|---|
| TF-MAJ-01 | 기술 기반 마지막 gate, 작업 맵 선행/TF-01/5절, TASK next action | TF-01~10의 공통 선행을 `TASK-004 done`으로 고정했다. 이는 Reviewer Blocker/Major 0과 동일 Gmail thread 사용자 명시 승인까지 포함하며, approval 전 manifest/lockfile/CI/infra/migration/shared package/provider/product code 변경을 금지한다. |
| TF-MAJ-02 | 작업 맵 TF-09, ownership 규칙 | TF-09 Backend single writer가 모든 workspace manifest·root scripts·`pnpm-lock.yaml`을 소유한다. 병렬 태스크는 dependency request만 handoff하고 TF-09 serial checkpoint의 clean install/consumer build/typecheck 증거 후 진행한다. |
| TF-MAJ-03 | 작업 맵 TF-10, 승인 test-ID 추적표, TF-03 | 정의되지 않은 `PUB-*`/`TX-*`는 completion/CI ID로 사용하지 않도록 제거했다. 실제 정의된 IDs의 FR/NFR→TF→artifact 표를 추가했고, 누락 case는 TF-10 별도 승인 contract-catalog task가 실제 ID를 얻기 전 TF-03 수용 기준에 편입하지 못하게 했다. |
| TF-MIN-01 | 기술 기반 상태, TASK verification/next action, 이 handoff | final FE/BE feasibility Passed와 Reviewer changes-requested 반영 상태·다음 담당자(Reviewer)를 동기화했다. |
| TF-MIN-02 | 기술 기반 후보 표·TF-08 gate | feasibility는 challenge adapter 가능성만 확인하고 vendor/region/cost/privacy approval·account/secret은 TF-08 명시 decision 뒤로 일치시켰다. |
| TF-SUG-01 | 작업 맵 TF-01/09 완료 조건 | CI baseline과 TF-09 checkpoint에서 workspace manifest/conditional export/browser bundle 경계를 검사하도록 명시했다. 태스크별 path-owner manifest/CODEOWNERS 도입은 TF-09 implementation review에서 결정한다. |

- Completion condition: Reviewer가 반영본에서 Major 0 및 승인 문서 drift 없음, 구현 전 approval gate와 manifest/lockfile ownership을 확인한다.

## 2026-08-07: Planner → Reviewer (재검토)

- Status: Ready for review
- Inputs: 반영본 `TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`, `TASK.md`, 이 해결 추적, FE/BE final feasibility review 및 기존 `REVIEW.md`
- Verification requested: (1) `TASK-004 done`+Gmail 승인 전 TF 시작 불가, (2) TF-09 manifest/lockfile 단일 writer와 serial handoff, (3) 실제 승인 test IDs만 쓰는 추적표와 TF-10 catalog gate, (4) vendor/region gate 및 current state가 REVIEW.md finding을 모두 해소하는지 확인한다.
- Known constraints: Reviewer 통과도 사용자 승인이 아니며, Gmail 명시 회신 전 docs 승격·approved/done 상태·구현을 시작하지 않는다.
- Completion condition: Reviewer Blocker/Major 0이면 `user_approval` 준비 여부를 확인한다.
- Next action: Reviewer 재검토.

## 2026-08-07: Planner — Reviewer R2 finding 해결 추적

- Status: Changes incorporated; Reviewer 재검토 대기
- Inputs: `REVIEW.md` R2 (Blocker 0/Major 1/Minor 1), TASK-002 current Reviewer/UX status
- Changed artifacts: `TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`, `TASK.md`, 이 handoff. 제품 코드·공유 계약·승인 docs·Figma·Gmail은 변경하지 않았다.

| Finding | 반영 위치 | 해결 내용 / 재검토 기준 |
|---|---|---|
| TF-R2-MAJ-01 | 기술 기반 3.1절, 작업 맵 DAG·TF-09·TF-01 | TF-09-A bootstrap manifest/lockfile checkpoint를 TF-01보다 먼저 둔다. TF-01은 manifest writer가 아니며 TF-09-A 결과 위에서 install/discovery·CI/compose scaffold만 검증한다. Web/API/package build·unit은 TF-02 이후 TF-09 checkpoint에 배정해 순환을 제거했다. |
| TF-R2-MIN-01 | 작업 맵 1·2·5·6절, TASK scope/risk/next action | TASK-002 core frames와 Reviewer visual review 완료, user approval/explicit UX handoff 대기 상태로 갱신했다. TF-05/06의 user approval+handoff gate는 유지한다. |

- Completion condition: Reviewer가 TF-09-A → TF-01 → TF-02의 실행 가능 DAG, 단일 manifest writer, TASK-002 최신 상태와 사용자 승인 gate를 확인한다.

## 2026-08-07: Planner → Reviewer (R2 재검토)

- Status: Ready for review
- Inputs: R2 반영본 `TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`, `TASK.md`, 이 해결 추적 및 `REVIEW.md`
- Verification requested: TF-09-A가 TF-01보다 선행하고 TF-01이 아직 없는 app/package build를 요구하지 않는지, TASK-002의 Figma core-frame/Reviewer review 완료·user approval/handoff 대기 상태가 정확한지 확인한다.
- Known constraints: Reviewer 통과도 사용자 승인이 아니며, TASK-004와 TASK-002 각 Gmail 명시 승인 및 후속 handoff 전 구현은 시작하지 않는다.
- Completion condition: Reviewer Blocker/Major 0이면 TASK-004 Gmail user approval 준비 여부를 확인한다.
- Next action: Reviewer R2 재검토.
