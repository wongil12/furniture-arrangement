# TASK-20260809-009: TF-09-B Dependency checkpoint

- Status: done
- Owner: Backend Developer
- Reviewer: Reviewer
- Created: 2026-08-09
- Updated: 2026-08-09
- Depends on: TASK-20260807-006, TASK-20260807-007 dependency request
- Blocks: TASK-20260807-007 dependency-consuming verification
- Files owned: root/app/package manifests, `pnpm-lock.yaml`, `pnpm-workspace.yaml`(remediation 기간의 `allowBuilds` 정책만), 이 태스크 폴더

## Goal

TASK-007의 승인된 TF-02 구현에 필요한 의존성을 manifest/lockfile 단일 writer checkpoint에서 정확한 버전으로 통합하고 소비자 검증 기준선을 만든다.

Reviewer remediation에서는 `pnpm-workspace.yaml`의 supply-chain `allowBuilds` 정책만 Backend single writer가 보완한다. 이 임시 소유는 TASK-009 Reviewer 승인·완료 뒤 TASK-006/TF-01 foundation ownership으로 반환한다.

## Inputs

- `workspace/tasks/TASK-20260807-007-domain-contract-migrations/artifacts/DEPENDENCY_REQUEST.md`
- DEC-011과 `docs/architecture/IMPLEMENTATION_TASK_MAP.md`의 TF-09 규칙

## Acceptance criteria

- [x] 요청 패키지·버전·workspace·rationale가 manifest 변경과 정확히 일치한다.
- [x] 제품 소스와 TASK-007 소유 파일을 수정하지 않는다.
- [x] pnpm lockfile-only, fresh normal frozen install, normal offline frozen install이 통과한다.
- [x] 6개 workspace discovery와 기존 dependency direction을 보존한다.
- [x] 변경 소비자 package의 typecheck/test/build script가 실제 구현 전 성공으로 위장되지 않는다.
- [x] lockfile과 manifest diff 및 supply-chain 증거를 기록한다.
- [x] DEC-013 최소 `allowBuilds` 정책(`esbuild: true`, `protobufjs: false`, `ssh2: false`, `cpu-features: false`)만 YAML에 반영하고 Reviewer 재검토를 요청한다.

## Verification

상세 결과는 `artifacts/CHECKPOINT_VERIFICATION.md`에 있다. JSON/request diff,
lock importer, 6 workspace와 dependency direction을 검증했다. lockfile-only
54.3s, 별도 fresh workspace normal frozen 1.4s, normal offline frozen 231ms로
통과했고 자동 미결정 build는 0, esbuild binary는 `0.28.2`다. 최종 lock hash는
`926c24b8c2f3a0de26e060a1403b562628a37dbe4250a60bef6af8a494c31121`이다.

## Next action

Reviewer 승인 완료(Blocker 0 / Major 0). `pnpm-workspace.yaml` ownership은
TASK-006/TF-01 foundation으로 반환하며 TASK-007 구현·검증을 재개한다.
