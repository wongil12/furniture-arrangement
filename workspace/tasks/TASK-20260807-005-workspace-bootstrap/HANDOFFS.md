# Handoffs

## 2026-08-07: Root → Backend Developer

- Status: Ready
- Inputs: 승인된 TASK-004 기술 기반과 구현 태스크 맵
- Changed artifacts: TASK-005 골격
- Known constraints: manifest/lockfile single writer; TF-01 파일과 제품 코드 제외
- Completion condition: clean/frozen install과 workspace discovery 증거
- Next action: TF-09-A 구현

## 2026-08-07: Planner → Backend Developer / Reviewer (DEC-010 긴급 소유권 정정)

- Status: Ready for review
- Inputs: pnpm workspace discovery가 root `pnpm-workspace.yaml`을 요구한다는 TASK-005 실행 발견, `workspace/shared/DECISIONS.md` DEC-010 Proposed
- Changed artifacts: TASK-005가 minimal `pnpm-workspace.yaml`을 TF-09-A single-writer checkpoint에서 생성하고, TASK-006이 완료 handoff 뒤 확장 설정을 인수하도록 TASK/HANDOFF를 정정했다. manifest 작업과 제품 코드는 되돌리지 않았다.
- Verification: TF-09-A → workspace discovery → TASK-006 handoff 순서에서 required file이 선행하도록 대조했다.
- Known constraints: TASK-005만 handoff 전 `pnpm-workspace.yaml`을 쓸 수 있다. Turbo/tsconfig/CI/compose와 handoff 뒤 확장은 TASK-006 소유다. 승인 `docs/architecture/`는 수정하지 않았다.
- Completion condition: Reviewer가 DEC-010의 single-writer/인수 경계와 TASK-005 discovery acceptance가 실행 가능함을 확인한다.
- Next action: Backend는 현재 manifest 작업을 유지하고 minimal workspace file을 checkpoint에 포함한다. Reviewer 긴급 검토.

## 2026-08-08: Backend Developer → Coordinator / Reviewer (install evidence blocked)

- From: Backend Developer
- To: Coordinator, Reviewer
- Date: 2026-08-08
- Status: Blocked
- Goal: TF-09-A의 genuine lockfile과 clean/frozen install 증거를 완료한다.
- Inputs and decisions: 승인 기술 기반, Reviewer 승인 DEC-010 실행 정정, `artifacts/TF-09-A_VERIFICATION.md`
- Changed artifacts: root/app/package manifests, `.npmrc`, minimal `pnpm-workspace.yaml`, 검증 증거. `pnpm-lock.yaml`은 생성되지 않았다.
- Verification: Node 24.14.0 / pnpm 11.16.0에서 root+5 workspace discovery, JSON parse, dependency direction, placeholder non-zero 경계 PASS. YAML SHA-256은 `08d75840c97ab0e72d1d9b5b84a17e47a2e06cb159a5fbec5ee0a6a56682dad7`이다.
- Known constraints and open questions: offline store에 Turbo 2.10.7 metadata가 없고 sandbox registry DNS는 `ENOTFOUND`다. escalated install은 승인 대기 중 외부 중단돼 결과가 없다. partial/수기 lockfile은 만들지 않았다.
- Acceptance criteria: scoped registry install 또는 approved pre-seed 후 `pnpm-lock.yaml` 생성, clean install, `--frozen-lockfile --offline` 재설치에서 lockfile hash 불변, 6 workspace 재발견.
- Next action: 네트워크/캐시가 준비되면 Backend single writer가 30초 제한 검증을 재개한다. 그 전 TASK-006은 blocked다.

## 2026-08-09: Backend Developer → Reviewer (TF-09-A completion)

- From: Backend Developer
- To: Reviewer
- Date: 2026-08-09
- Status: Ready for review
- Goal: TF-09-A manifest/lockfile bootstrap과 DEC-010 인수 경계를 최종 검토한다.
- Inputs and decisions: 승인된 `docs/architecture/TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`, Reviewer 승인 DEC-010, `artifacts/TF-09-A_VERIFICATION.md`
- Changed artifacts: root/app/package manifests, `.npmrc`, minimal `pnpm-workspace.yaml`, pnpm-generated `pnpm-lock.yaml`, TASK-005 검증·상태 문서
- Verification: lockfile-only PASS 1.2s; frozen install PASS 0.903s; frozen offline PASS 0.179s 및 Backend 재확인 187ms; root+5 discovery PASS; JSON_OK 6; lockfile SHA-256 `326a4b5cd2c2375b9705d56b7a8350311cd070c4662aeeefe646b741eabe19ef`
- Known constraints and open questions: package build/lint/test/typecheck는 후속 TF 구현 전 의도적으로 `NOT_IMPLEMENTED` non-zero다. TASK-006은 Reviewer handoff 뒤 YAML을 인수하되 두 discovery glob을 보존하고 manifest/lockfile을 직접 수정하지 않는다.
- Acceptance criteria: Reviewer가 Blocker/Major 0, lockfile 재현성, dependency direction, placeholder 경계와 TF-09→TF-01 single-writer 인수를 확인한다.
- Next action: Reviewer 최종 검토. 승인 전 TASK-006은 시작하지 않는다.

## 2026-08-09: Planner → Reviewer (BOOT-MAJ-01 resolution)

- Status: Ready for review
- Inputs: `REVIEW.md` BOOT-MAJ-01/BOOT-MIN-01, DEC-010 Reviewer acceptance, `workspace/shared/DECISIONS.md` DEC-011 Proposed, `artifacts/TF-09-A_VERIFICATION.md`
- Changed artifacts: DEC-010을 Reviewer 수용 근거로 Accepted 처리했고, DEC-011에 Node engine/pnpm/Turbo/TypeScript exact pin과 후속 approval boundary를 기록했다. 승인 요청 초안과 verification artifact에 동일 scope를 동기화했다. manifest/lockfile/product code는 수정·되돌리지 않았다.
- Verification: pin은 Node `>=24 <25`, pnpm `11.16.0`, Turbo `2.10.7`, TypeScript `7.0.2`; lockfile SHA-256과 6 workspace/clean frozen evidence는 existing Backend artifact를 참조한다. cold-cache offline은 bootstrap CI requirement가 아님을 명시했다.
- Known constraints: DEC-011은 Proposed이며 Reviewer Blocker/Major 0과 동일 Gmail thread의 명시 사용자 승인 전 TASK-005는 `agent_review`를 유지한다. TASK-006 시작, pin 변경, lockfile regeneration은 금지다.
- Completion condition: Reviewer가 BOOT-MAJ-01/BOOT-MIN-01 해결과 APPROVAL_EMAIL 범위를 확인해 `Ready for user approval`을 판정한다.
- Next action: Reviewer 재검토. 이후에만 Gmail approval request를 발송한다.

## 2026-08-09: Planner → Reviewer (BOOT-MAJ-02 resolution)

- Status: Ready for review
- Inputs: `REVIEW.md` BOOT-MAJ-02, root `AGENTS.md` Gmail subject rule
- Changed artifacts: `APPROVAL_EMAIL.md` subject의 축약 ID를 canonical task ID `TASK-20260807-005-workspace-bootstrap`로 정정했다. 그 외 approval scope/evidence 및 제품·manifest·lockfile은 변경하지 않았다.
- Verification: subject가 `[Furniture][Approval][TASK-20260807-005-workspace-bootstrap] ...` 형식과 일치한다.
- Known constraints: Reviewer 재검토와 명시 Gmail 승인 전 태스크는 `agent_review`를 유지하고 TASK-006은 시작하지 않는다.
- Completion condition: Reviewer가 BOOT-MAJ-02 해소와 approval request 형식을 확인한다.
- Next action: Reviewer 재검토.
