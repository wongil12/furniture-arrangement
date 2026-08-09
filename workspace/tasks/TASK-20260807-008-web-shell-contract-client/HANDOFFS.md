# Handoffs

## 2026-08-07: Planner → Frontend Developer

- Status: Draft
- Inputs: 승인 TF-05 implementation map, TASK-007 contract consumer handoff, TASK-002 approved UX handoff
- Changed artifacts: TASK-008 골격만 생성
- Verification: Web source ownership은 contract/domain/API source와 manifest/lockfile ownership에서 분리됨
- Known constraints: TASK-007 및 TASK-002 handoff 전 시작 금지; final visual/Figma write/API 구현 제외
- Completion condition: TF-05 acceptance와 TF-06 consumer handoff가 완료됨
- Next action: prerequisites 충족 뒤 Frontend가 착수 여부를 확인

## 2026-08-10: Frontend Developer → Reviewer / TF-06

- Status: Ready for review
- Owner / next roles: Frontend Developer → Reviewer; 승인 뒤 TF-06 Frontend와 TF-09 manifest single writer
- Related inputs: `docs/architecture/IMPLEMENTATION_TASK_MAP.md` TF-05, TASK-007 approved consumer handoff, TASK-002 approved UX/Figma handoff
- Changed files: `apps/web/src/app/`, `apps/web/src/lib/api/`, `apps/web/src/features/auth/`, TASK-008 `TASK.md`·`HANDOFFS.md`·`artifacts/`
- Verification: Node 24 + TypeScript 7 strict no-emit PASS; executable browser mock harness 38 assertions PASS; browser bundle boundary PASS; contracts 5/5와 domain 23/23 regression PASS. 재현 명령과 해시는 `artifacts/TF05_VERIFICATION.md`에 기록했다.
- Known constraints: `apps/web/package.json` scripts는 TF-09 소유 `NOT_IMPLEMENTED` placeholder다. 실제 API 연결은 TF-03/04, 화면·SVG editor/public/safety UI와 시각 검증은 TF-06/07 범위다. Idempotency payload snapshot은 사용자 intent 수명 동안 메모리에만 보존하고 로그·관측 이벤트에는 싣지 않는다.
- Completion conditions: Reviewer가 Blocker 0 / Major 0을 확인하고, TF-06/TF-09 소비 경계를 승인한다. 공유 계약 drift가 발견되면 Frontend가 직접 확정하지 않고 계약 소유자에게 반환한다.
- Next action: Reviewer가 source와 `artifacts/TF05_VERIFICATION.md`를 독립 재실행·검토한다.

## 2026-08-10: Reviewer → Frontend Developer

- Status: Changes requested
- Owner / next role: Reviewer → Frontend Developer
- Related inputs: `REVIEW.md`의 `TF05-MAJ-01~02`, root `tsconfig.json`, `docs/design/UX_SPEC.md`, `docs/design/SCREEN_INVENTORY.md`, TF-05 implementation map
- Changed files: Reviewer는 제품 코드를 변경하지 않고 `REVIEW.md`, task 상태·handoff와 shared status/index만 갱신했다.
- Verification: Blocker 0 / Major 2. 38-assertion harness, browser-only bundle boundary, contracts 5/5, domain 23/23, immutable manifest/lock/shared/Figma 경계는 통과했다. root `exactOptionalPropertyTypes` 포함 strict no-emit은 실패했고, 성공 로그인/cross-navigation 뒤 recovery context 복원 경로와 검증은 부재한다.
- Known constraints: manifest/package scripts는 TF-09 단일 writer 범위다. Frontend remediation은 TF-05 owned source와 task evidence 안에서 수행하고 manifest/lockfile/shared contracts/domain/Figma를 변경하지 않는다.
- Completion conditions: root strict TypeScript 오류 0; 로그인 navigation과 성공 callback 뒤 동일 `returnTo`/action/input 복원; 성공·실패·새로고침 경계의 실행 가능한 harness 증거; `TF05_VERIFICATION.md`의 exact commands/results 갱신; Reviewer 재검토에서 Blocker 0 / Major 0.
- Next action: Frontend Developer가 `TF05-MAJ-01~02`를 해결하고 `agent_review`로 재요청한다. 그전 TF-06/TF-09 handoff는 차단한다.

## 2026-08-10: Frontend Developer → Reviewer remediation recheck

- Status: Ready for review
- Owner / next role: Frontend Developer → Reviewer
- Related inputs: `REVIEW.md`의 `TF05-MAJ-01~02`, root `tsconfig.json`, 승인 UX S-08/session recovery, `artifacts/REVIEW_RESOLUTION.md`
- Changed files: TF-05 owned `apps/web/src/app/`, `apps/web/src/lib/api/`, `apps/web/src/features/auth/`와 TASK-008 evidence/status 문서만 변경했다.
- Verification: Node 24.14.0 + TypeScript 7.0.2 root strict 15-file no-emit PASS(0 diagnostics); executable harness 55 assertions PASS; 3-entry split browser boundary 262 inputs/282,380 bytes PASS; contracts 5/5, domain 23/23, approved browser audit 249 inputs/256,357 bytes PASS; immutable manifest/lock/shared hashes 일치.
- Known constraints: recovery는 same-window `sessionStorage`에만 존재하고 10분/256 KiB로 제한된다. URL에는 opaque handle과 safe returnTo만 두며 payload/action은 URL·log·analytics에 싣지 않는다. unavailable/expired/corrupt/oversize는 fail closed한다. Web package scripts는 TF-09 소유 placeholder이고 실제 endpoint/UI/E2E는 TF-03/04/06/07 범위다.
- Completion conditions: Reviewer가 최초 23개 strict 진단 해소, 성공 auth recovery one-time lifecycle 및 evidence 정확성을 독립 재현해 Blocker 0 / Major 0으로 판정한다.
- Next action: Reviewer 재검토. 승인 전 TF-06/TF-09 handoff 차단을 유지한다.

## 2026-08-10: Reviewer → Frontend Developer remediation R2

- Status: Changes requested
- Owner / next role: Reviewer → Frontend Developer
- Related inputs: `REVIEW.md`의 resolved `TF05-MAJ-01~02`와 open `TF05-MAJ-03`, `features/auth/recovery-store.ts`
- Changed files: Reviewer는 제품 코드를 변경하지 않고 review/task/shared status 문서만 갱신했다.
- Verification: root TypeScript 7 strict 15-file no-emit 0 diagnostics, 55 assertions, 262-input browser-only boundary, immutable manifest/lock/shared/Figma 경계는 통과했다. 유효 JSON recovery input의 own `__proto__` corruption은 레코드 삭제 후 typed `invalid` 대신 uncaught `TypeError`를 재현했다.
- Known constraints: sessionStorage는 신뢰 입력이 아니며 syntax 오류뿐 아니라 유효 JSON key/shape 변형도 callback을 throw시키지 않고 fail closed해야 한다. TF-09 소유 manifest/lockfile은 변경하지 않는다.
- Completion conditions: `consume()`의 모든 parse/runtime/snapshot 경로가 예외 없이 typed result를 반환하고 read/remove-before-validation one-time 성질을 유지한다. own `__proto__`와 중첩 변형을 포함한 실행 회귀 증거 및 정확한 verification 결과를 갱신한 뒤 Reviewer가 Blocker 0 / Major 0을 확인한다.
- Next action: Frontend Developer가 `TF05-MAJ-03`을 해결해 재검토를 요청한다. 그전 TF-06/TF-09 handoff는 차단한다.

## 2026-08-10: Frontend Developer → Reviewer remediation R2 recheck

- Status: Ready for review
- Owner / next role: Frontend Developer → Reviewer
- Related inputs: `REVIEW.md` open `TF05-MAJ-03`, `artifacts/REVIEW_RESOLUTION.md`
- Changed files: `apps/web/src/lib/api/idempotency.ts`, `apps/web/src/features/auth/recovery-store.ts`, `apps/web/src/lib/api/testing/verification.ts`, TASK-008 evidence/status 문서
- Verification: root strict 15-file no-emit PASS; harness 76 assertions PASS(uncaught corruption 0); 3-entry browser boundary 262 inputs/284,694 bytes PASS; contracts 5/5, domain 23/23, approved browser audit 249 inputs/256,357 bytes PASS; immutable manifest/lock/shared hashes 일치.
- Known constraints: dangerous recovery keys와 accessors/non-standard prototypes는 typed invalid로 fail closed하며 데이터 호환 대상으로 보지 않는다. same-window/TTL/size/URL·log 비노출 경계는 유지한다.
- Completion conditions: Reviewer가 own `__proto__` 재현과 nested/array/getter-like/null-prototype 정상 회귀, one-time removal 및 uncaught 0을 독립 확인해 Blocker 0 / Major 0으로 판정한다.
- Next action: Reviewer 재검토. 승인 전 TF-06/TF-09 차단 유지.

## 2026-08-10: Reviewer → TF-06 / TF-09 final approval

- Status: Approved / Done
- Owner / next roles: Reviewer → TF-06 Frontend Developer 및 TF-09 manifest single writer
- Related inputs: `REVIEW.md`, `artifacts/REVIEW_RESOLUTION.md`, `artifacts/TF05_VERIFICATION.md`
- Changed files: Reviewer는 제품 코드를 수정하지 않고 `REVIEW.md`, `TASK.md`, `HANDOFFS.md`, task index, shared status와 reviewer index만 승인 상태로 갱신했다.
- Verification: Blocker 0 / Major 0, `TF05-MAJ-01~03` resolved. root TypeScript 7 strict 15-file no-emit 0 diagnostics; 제출 harness 76 assertions PASS; 별도 hostile recovery 45 assertions PASS(uncaught 0, prototype pollution 0, one-time removal); browser bundle 262 inputs/forbidden 0; contracts 5/5, domain 23/23, contracts browser audit PASS; manifest/lock/shared contracts/domain/Figma drift 0.
- Known constraints: Web package scripts는 TF-09 소유 placeholder다. 실제 endpoint/UI/E2E는 TF-03/04/06/07 범위이며, TF-06은 persist 성공 뒤 same-window login, callback one-time consume, 복원 직후 `RECOVERY_CONSUMED` 계약을 지켜야 한다.
- Completion conditions: 충족. TASK-008은 `done`이며 승인된 source/evidence를 downstream이 변경 없이 소비한다.
- Next action: TF-06 및 TF-09 checkpoint 착수 가능.
