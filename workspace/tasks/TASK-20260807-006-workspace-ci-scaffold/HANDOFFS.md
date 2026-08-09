# Handoffs

## 2026-08-07: Planner → Backend Developer

- Status: Draft
- Inputs: 승인 `docs/architecture/IMPLEMENTATION_TASK_MAP.md` TF-01 및 TASK-005 TF-09-A output
- Changed artifacts: TASK-006 골격만 생성
- Verification: 파일 소유권이 TASK-005 manifest/lockfile와 겹치지 않음을 확인
- Known constraints: TASK-005 완료 전 시작 금지; 제품 코드, manifest/lockfile, migration, provider secret 제외
- Completion condition: TF-01 acceptance 및 clean install/compose/CI configuration evidence
- Next action: TASK-005 완료 후 Backend가 착수 여부를 확인

## 2026-08-07: Planner → Backend Developer / Reviewer (DEC-010 인수 조건)

- Status: Ready for review
- Inputs: `workspace/shared/DECISIONS.md` DEC-010 Proposed, TASK-005 minimal `pnpm-workspace.yaml` handoff
- Changed artifacts: TASK-006은 `pnpm-workspace.yaml`의 최초 생성자가 아니라 TASK-005 handoff 뒤 TF-01 확장 설정의 단일 소유자임을 명시했다.
- Verification: TASK-006이 TF-09-A discovery 이전 파일을 쓰지 않아 manifest/lockfile single-writer와 충돌하지 않음을 대조했다.
- Known constraints: TASK-005가 clean install/workspace discovery와 minimal file handoff를 완료하기 전 TASK-006은 proposed를 유지한다. 제품 코드·manifest/lockfile·승인 docs는 범위 밖이다.
- Completion condition: Reviewer가 initial writer(TASK-005)와 expansion writer(TASK-006)의 시간상 단일 소유를 확인한다.
- Next action: Reviewer 긴급 검토 후, TASK-005 handoff가 오면 Backend가 TASK-006 착수 여부를 판단한다.

## 2026-08-09: Backend Developer → Reviewer (TF-01 implementation)

- From: Backend Developer
- To: Reviewer
- Date: 2026-08-09
- Status: Ready for review
- Related requirements/decisions: `docs/architecture/IMPLEMENTATION_TASK_MAP.md` TF-01/TF-09, `docs/architecture/TECHNICAL_FOUNDATION.md` 2~3절·6~7절, DEC-010/011, TASK-005 completion handoff
- Changed files: handed-off `pnpm-workspace.yaml` extension, `turbo.json`, `tsconfig.json`, `infra/compose/`, `.github/workflows/ci-foundation.yml`, TASK-006 artifacts/status/handoff, shared INDEX/STATUS synchronization
- Verification: frozen offline install PASS; root strict tsconfig PASS; Turbo lint/typecheck 10-task dry graph PASS; workspace/Compose/workflow YAML and root JSON parse PASS; six workspaces preserved; immutable manifest/`.npmrc` hashes and lockfile SHA-256 unchanged; detailed evidence is `artifacts/TF-01_VERIFICATION.md` and pins are `artifacts/TOOLCHAIN_MATRIX.md`
- Known constraints/open questions: this host has no Docker/PostgreSQL/Redis binaries, so dynamic Compose health and `nginx -t` are deliberately NOT RUN locally. Scaffold evidence is the bounded/finally/terminal required-check configuration; actual dynamic PASS is enforced by `TF-01 required gate` in CI. App/package placeholder lint/typecheck/build/unit remain out of TF-01 scope. No API/schema/authorization contract changed.
- Completion condition: Reviewer confirms Blocker/Major 0, verifies official browser drift, bounded Docker/Nginx required-check configuration, SPA exclusions, and manifest/lockfile single-writer boundary. Branch protection requires the terminal gate before merge/downstream progression.
- Next action: Reviewer re-reviews TF01-MAJ-01/02 resolution; on approval, TASK-006 becomes `done` and TASK-007 may move to `in_progress` subject to the required CI gate.

## 2026-08-09: Backend Developer → Reviewer (TF01-MAJ-01/02 resolution)

- From: Backend Developer
- To: Reviewer
- Date: 2026-08-09
- Status: Ready for review
- Related requirements/decisions: `REVIEW.md` TF01-MAJ-01/02 and TF01-SUG-01, approved TF-01/TF-09 map, DEC-010/011/012
- Changed files: `.github/workflows/ci-foundation.yml`, new `.github/workflows/ci-foundation-browser-drift.sh`, `artifacts/TOOLCHAIN_MATRIX.md`, `artifacts/TF-01_VERIFICATION.md`, new `artifacts/REVIEW_RESOLUTION.md`, TASK/HANDOFF/INDEX/STATUS synchronization
- Verification: official four-browser source drift PASS under a 90-second local alarm; workflow YAML/required dependency graph and browser script syntax PASS; Docker job has 8-minute whole-job and 30/60/75/90-second command bounds with always-run status/cleanup; frozen offline install, root tsc, Turbo dry graph, YAML/JSON/SPA, six workspace and immutable hashes are re-run separately and recorded in the verification artifact
- Known constraints/open questions: Docker dynamic commands remain NOT RUN on this host and are not represented as PASS. `TF-01 required gate` cannot succeed in CI unless `Local services required check` actually reports PostgreSQL/Redis healthy and `nginx -t` passes. Repository branch protection must require the terminal check.
- Completion condition: Reviewer verifies both Majors resolved at the scaffold evidence boundary, Blocker/Major 0, and exact required-check name/policy for downstream coordination.
- Next action: Reviewer re-review. TASK-007 remains blocked until approval and the required CI gate policy is active.

## 2026-08-09: Backend Developer → Reviewer (R2 Major resolution)

- From: Backend Developer
- To: Reviewer
- Date: 2026-08-09
- Status: Ready for review
- Related requirements/decisions: latest `REVIEW.md` R2 TF01-MAJ-01/02, approved TF-01/TF-09 map, DEC-010/011/012
- Changed files: `.github/workflows/ci-foundation-browser-drift.sh`, `.github/workflows/ci-foundation.yml`, `artifacts/TOOLCHAIN_MATRIX.md`, `artifacts/TF-01_VERIFICATION.md`, `artifacts/REVIEW_RESOLUTION.md`, TASK/HANDOFF/INDEX/STATUS synchronization
- Verification: Chrome/Edge/Firefox current+previous are now derived from full official stable history independently of pins, with descending adjacent-major assertions; Firefox current channel and history are cross-checked; Safari ordered adjacent releases remain source-derived. Built-in regression fixtures reject next-major drift, reversal, previous mismatch, duplicate pair, and malformed/empty value. The final actual four-source run returned `BROWSER_SOURCE_DRIFT_OK` in 1.92s under the 90s outer bound. Frozen offline install (216ms), root tsc, five-package/ten-task Turbo dry graph, JSON/YAML, browser script syntax, SPA rules, static required graph, timeout/always cleanup assertions, owned hashes, and immutable TASK-005 hashes all PASS.
- Known constraints/open questions: Docker/PostgreSQL/Redis/Nginx are unavailable locally, so dynamic health, Nginx syntax, timeout injection, and cleanup execution remain NOT RUN. The local-services job is now 15 minutes, checkout is bounded to 2 minutes, and the artifact proves 170s final slack plus cleanup starting with at least 240s for its maximum 70s bound. CI terminal gate and branch protection must supply the actual dynamic PASS before merge/downstream progression. No API/schema/authorization contract changed.
- Completion condition: Reviewer confirms R2 Blocker/Major 0, source-derived browser ordering/drift rejection, and sufficient cleanup slack; then TASK-006 can complete and TASK-007 may start subject to the required terminal CI gate.
- Next action: Reviewer re-review; TASK-007 remains blocked until that verdict.

## 2026-08-09: Planner → TASK-006 foundation owner (DEC-013 temporary ownership transfer)

- Status: Waiting for remediation
- Inputs: TASK-009 Reviewer Major, `workspace/shared/DECISIONS.md` DEC-013 Accepted
- Changed artifacts: `pnpm-workspace.yaml`의 TF-01 completion ownership은 TASK-009 remediation 동안 일시 정지한다. TASK-009 Backend single writer가 `allowBuilds` policy만 수정하고 Reviewer 승인·완료 handoff 뒤에 TASK-006으로 반환한다.
- Verification: TASK-006의 Turbo/CI/compose/root config 소유와 manifest/lockfile 경계는 바뀌지 않는다.
- Known constraints: TASK-006은 remediation 중 `pnpm-workspace.yaml`을 수정하지 않는다. 허용 범위는 `esbuild:true`, `protobufjs:false`, `ssh2:false`, `cpu-features:false`뿐이며 제품/manifest/lock/source는 범위 밖이다.
- Completion condition: TASK-009 Reviewer 승인 handoff가 YAML policy·single writer·return을 확인한다.
- Next action: TASK-009 완료 후 TASK-006이 foundation ownership을 재개하고 TASK-007 handoff를 진행한다.
