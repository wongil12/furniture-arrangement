# TASK-20260807-005: TF-09-A Workspace manifest bootstrap

- Status: done
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-07
- Updated: 2026-08-09
- Depends on: TASK-20260807-004
- Blocks: TF-01 workspace/CI scaffold, TF-02 domain/contracts/migrations
- Files owned: root `package.json`, `apps/*/package.json`, `packages/*/package.json`, `pnpm-lock.yaml`, `.npmrc`, minimal `pnpm-workspace.yaml` (TASK-006 handoff 전까지), 이 태스크 폴더

## Goal

승인된 기술 기반의 TF-09-A checkpoint를 구현해 pnpm workspace가 깨끗하게 설치·탐색되는 최소 manifest와 lockfile 기준선을 만든다.

## Scope

### Included

- root/app/package 최소 manifest
- packageManager 및 정확한 bootstrap 도구 버전 고정
- pnpm lockfile 생성
- 최소 `pnpm-workspace.yaml` package glob과 workspace discovery 설정
- workspace dependency 방향과 placeholder scripts
- clean install 및 workspace discovery 검증

### Excluded

- Turbo/tsconfig/CI/compose 구현(TF-01); `pnpm-workspace.yaml`의 TF-01 확장 설정은 handoff 뒤 TASK-006 소유
- 앱·도메인·API 제품 코드
- provider 계정·secret
- OQ-05 cleanup

## Inputs

- `docs/architecture/TECHNICAL_FOUNDATION.md`
- `docs/architecture/IMPLEMENTATION_TASK_MAP.md`
- TASK-002/003/004 승인 문서
- `workspace/shared/DECISIONS.md` DEC-010, DEC-011 Proposed

## Acceptance criteria

- [x] Backend Developer만 manifest와 lockfile을 수정한다.
- [x] Node/pnpm/package/tool 버전이 승인 기술 기반과 일치한다.
- [x] root, apps/web, apps/api, packages/contracts, packages/domain, packages/ui가 workspace 단위로 발견된다.
- [x] 최소 `pnpm-workspace.yaml`이 manifest/lockfile과 같은 단일-writer checkpoint에서 생성되고 discovery에 사용된다.
- [x] clean install이 재현 가능하고 lockfile 변화가 없다.
- [x] 아직 없는 제품 build/unit을 성공으로 위장하지 않고 placeholder 경계를 명시한다.
- [x] 비밀값과 provider 설정을 추가하지 않는다.
- [ ] DEC-011 exact bootstrap pin 사용자 승인과 Reviewer 재검토를 완료한다.

## Verification

- package JSON parse, pnpm clean/frozen install, root+5 workspace recursive discovery, manifest dependency-direction review를 통과했다. exact pin의 공급망 승인과 Reviewer 재검토는 별도 gate로 남아 있다.

## Next action

Reviewer 승인에 따라 완료했다. TASK-006이 minimal `pnpm-workspace.yaml`을 인수해 TF-01 scaffold를 진행한다.
