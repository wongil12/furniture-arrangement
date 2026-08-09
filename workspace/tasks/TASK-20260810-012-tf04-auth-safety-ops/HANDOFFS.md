# Handoffs

## 2026-08-10: Planner → Backend Developer / Reviewer

- Status: Ready for review
- Inputs: approved implementation map TF-04, TASK-007/009 approved handoffs, DEC-004/006/007/012
- Changed artifacts: TASK-012 planning skeleton만 생성했다.
- Verification: auth/feedback/safety/ops/infrastructure files를 TASK-011 publication modules와 분리했고 manifest/lockfile/script는 TASK-013 single writer로 제외했다.
- Known constraints: provider account/secret, production topology, common contract/migration and CI edits are scope 밖이다. 새 dependency는 exact request로만 TASK-013에 전달한다.
- Completion condition: security/fault evidence, exact dependency handoff, TF-06 auth consumer contract를 Reviewer가 Blocker/Major 0으로 승인한다.
- Next action: Backend Developer TF-04 implementation → dependency request → TASK-013 / TASK-014 handoff.

## 2026-08-10: Planner → Backend Developer / Reviewer (TF-02-B schema gate)

- Status: Ready for review
- Inputs: TASK-012 auth schema-gap finding; TASK-015 migration/role-grant remediation handoff; approved TF-02/TF-04 contracts
- Changed artifacts: TASK-012은 service/ports/security/fault 및 SQL adapter contract를 계속 소유한다. `infra/migrations/`와 `apps/api/src/db/` migration/DB-contract fixtures는 TASK-015 single writer로 분리했다.
- Verification: TASK-012은 schema DDL/grant 파일을 수정하지 않으며, schema-consuming PostgreSQL acceptance는 TASK-015 Reviewer approval을 start gate로 둔다.
- Known constraints: TASK-015 승인 전 auth/OIDC/internal-grant tables 또는 Feedback/Report UPDATE grant에 의존하는 PG evidence를 PASS·완료로 주장하지 않는다. API/domain/permission 의미 확장은 별도 DEC가 필요하다.
- Completion condition: TASK-015 Reviewer-approved schema handoff를 소비해 TASK-012의 PostgreSQL acceptance와 security/fault evidence를 완결한다.
- Next action: TASK-012 service/adapter work와 TASK-015 migration remediation 병렬 진행 → TASK-015 Reviewer → TASK-012 PG acceptance → TASK-013.

## 2026-08-10: Backend Developer → Reviewer / TASK-015 / TASK-013 / TASK-014

- Status: Ready for review
- Related requirements/decisions: approved TF-04 implementation map, DEC-004/005/006/007/008/012, AUTH-01~12, FDBK-01~18, SAFE-01~32, PROXY-01~21, IDEM-01~10, OBS-01~08, OQ-05 cleanup-off
- Changed files: `apps/api/src/auth/`, `feedback/`, `safety/`, `ops/`, `infra/ops/`, TASK-012 artifacts/TASK/HANDOFF; shared INDEX/STATUS status synchronization only
- Verification: TF-04 strict TypeScript PASS (0 diagnostics); production-source build PASS (24 modules/72 isolated artifacts, tests excluded); TF-04 Vitest 5 files/41 tests PASS; contracts/domain/DB static regression 4 files/36 tests PASS; `git diff --check` PASS. Exact commands and catalog mapping are in `artifacts/TF04_VERIFICATION.md`.
- Security/fault evidence: hashed session/CSRF, idle/absolute TTL and rotation/revoke; PKCE/state/nonce/safe returnTo/internal grants; exact issuer+jti scope and token-excluding request hash; trusted-proxy/IP canonicalization and HKDF current/previous marker; replay-before-quota/expiry; quota/HMAC/session/audit/event/cache fault isolation; allowlisted redaction; OQ-05 destructive cleanup absent.
- Dependency/script impact: no new package dependency. TASK-013 alone should add requested `build:tf04`, `test:tf04`, `typecheck:tf04` leaf scripts and merge aggregate API scripts; TASK-012 changed no manifest/lock/package script.
- Known constraints: TASK-015 remains `changes_requested` for `TF02B-MAJ-01` live backfill fixture sequencing. Its schema shape matches the compiled TF-04 adapter, but exact PostgreSQL 18.4 schema-consuming acceptance is still `NOT RUN`/gated and is not claimed as PASS. Provider/region/topology/secrets and production runbooks remain TF-08.
- Consumer contract: TASK-011/014 should reuse `auth/resource-policy.ts`, `SessionService` cookie/CSRF/error semantics, immutable idempotency intent, Feedback status/count DTO, and safety 401/403/404/409/422/429/503 behavior. Do not add direct Snapshot routes or trust actor IDs from bodies/IdP roles.
- Completion condition: Reviewer finds Blocker/Major 0 in the submitted module evidence; TASK-015 Reviewer approval then permits the live PG consumer check and closure of the single remaining acceptance item. TASK-013 script checkpoint must pass before TASK-014 starts.
- Next action: Reviewer module review in parallel with TASK-015 remediation → TASK-015 approval/live PG consumer check → TASK-013 → TASK-014.

## 2026-08-10: Reviewer TASK-015 gate release → Backend Developer

- Status: Ready for PostgreSQL acceptance
- Inputs: TASK-015 Reviewer report — Blocker 0 / Major 0, `TF02B-MAJ-01` resolved; exact migration SHA `6379554f…44ce`
- Changed artifacts: TASK-012 제품/service source는 수정하지 않고 TASK/HANDOFF와 shared task status만 gate-open 상태로 동기화했다.
- Verification: TASK-015 required fixture가 0001/0002 → existing principal → 0003 backfill → app bootstrap/negative ACL → full replay 0을 수행하며 exact PG18.4 required→terminal graph가 fail closed임을 확인했다. Local live run은 NOT RUN이며 TASK-012 결과로 선반영하지 않는다.
- Known constraints: TASK-012 adapter/service schema-consuming test 자체는 아직 PASS가 아니다. required CI 또는 동일 exact runtime에서 독립 evidence를 남겨야 한다.
- Completion condition: TASK-012가 승인 schema/grant shape를 실제로 소비하고 auth/OIDC/grant/Feedback/Report 허용·거절 및 fault behavior를 exact PostgreSQL에서 증명한다.
- Next action: Backend Developer exact PostgreSQL schema-consuming acceptance → Reviewer TASK-012 review.

## 2026-08-10: Reviewer → Backend Developer / Planner

- Status: Changes requested
- Related requirements/decisions: TASK-012 acceptance criteria, approved AUTH-01~12/FDBK-01~18/SAFE-01~32/PROXY-01~21/IDEM-01~10/OBS-01~08, DEC-004/005/006/007/008/012, `REVIEW.md` `TF04-MAJ-01~04`
- Changed files: Reviewer는 제품·migration·manifest/lock·CI·`docs/`·Figma를 수정하지 않고 TASK-012 REVIEW/TASK/HANDOFF, task INDEX/shared STATUS, reviewer index만 갱신했다.
- Verification: strict TypeScript PASS; production build 24 modules/72 artifacts PASS; TF-04 5 files/41 tests PASS; contracts/domain/DB static 4 files/37 tests PASS; diff check PASS. Exact PG18.4 TF-04 consumer는 runtime·executable 부재로 NOT RUN이며 static SQL marker test로 대체하지 않았다. 신규 dependency는 없고 exact leaf script request는 확인했다.
- Findings: production PostgreSQL safety/feedback/idempotency/ops adapter와 단일 transaction 증거 부재; idle-expired rotate 성공·revoke race authentication; invalid challenge signature의 503 오분류; SAFE-08/12/13/16·PROXY-16·OBS-08 등 catalog 과대 매핑.
- Completion condition: `TF04-MAJ-01~04`의 재현이 모두 교정되고 exact PG18.4 consumer·transaction/fault/race와 누락 catalog 증거를 Reviewer가 독립 재실행해 Blocker 0 / Major 0을 확인한다.
- Next action: Backend Developer remediation; Comment/Proposal quota consumer 파일 소유권이 TASK-011과 겹치면 Planner가 single writer/선행 관계를 먼저 지정한다 → Reviewer re-review.
