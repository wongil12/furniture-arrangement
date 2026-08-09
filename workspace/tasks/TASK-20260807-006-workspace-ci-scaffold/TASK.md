# TASK-20260807-006: TF-01 Workspace/CI scaffold

- Status: done
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-07
- Updated: 2026-08-09
- Depends on: TASK-20260807-005
- Blocks: TASK-20260807-007
- Files owned: handed-off `pnpm-workspace.yaml`의 TF-01 확장 설정, `turbo.json`, root TypeScript config, `infra/compose/`, `.github/workflows/ci-*`, this task folder

## Goal

승인된 TF-01에 따라 TF-09-A bootstrap manifest 위에서 workspace/CI/로컬 compose의 기준선을 만든다.

## Scope

### Included

- TASK-005가 생성한 최소 `pnpm-workspace.yaml` 인수·확장, Node·pnpm·Turbo workspace configuration과 root TypeScript configuration
- local PostgreSQL/Redis compose scaffold와 non-sensitive environment example
- lint/typecheck CI configuration parsing, SPA fallback rule, tool/browser/image version evidence

### Excluded

- root/app/package manifests, root scripts, `.npmrc`, `pnpm-lock.yaml` 변경(TASK-005/TF-09 단일 writer); TASK-005 handoff 전 `pnpm-workspace.yaml` 변경
- domain/API/Web 제품 코드·migration·provider secret·cloud resource
- Web/API/package build·unit 성공 요구(TF-02 이후 checkpoint)

## Inputs and decisions

- `docs/architecture/IMPLEMENTATION_TASK_MAP.md` TF-01/TF-09
- `docs/architecture/TECHNICAL_FOUNDATION.md` 2~3절, 6~7절
- TASK-005 TF-09-A handoff

## Deliverables

- workspace/CI/compose scaffold와 검증 기록
- TASK-005 manifest/lockfile consumer handoff

## Acceptance criteria

- [x] TASK-005 TF-09-A clean install/workspace discovery 증거를 입력으로 받는다.
- [x] TASK-005가 생성한 minimal `pnpm-workspace.yaml`을 handoff 뒤에만 인수·확장하며, discovery glob을 무단 축소하지 않는다.
- [x] Node patch·pnpm·Turbo·browser matrix·image digest 기준이 승인 맵과 일치한다.
- [x] local PostgreSQL/Redis health와 root lint/typecheck/CI configuration parsing을 재현한다. Scaffold에서는 bounded `Local services required check`와 이를 필수 dependency로 둔 `TF-01 required gate` 구성을 검증했으며, 실제 dynamic PASS는 CI merge/downstream gate다. 현재 Docker-less host의 local PASS로 주장하지 않는다.
- [x] SPA fallback은 `/api/*`, OIDC callback, static asset을 가로채지 않는다.
- [x] manifest/lockfile·제품 코드·migration·provider account/secret을 수정하지 않는다.

## Verification

`artifacts/TF-01_VERIFICATION.md`에 frozen/offline install, 6 workspace discovery,
strict tsconfig, Turbo dry graph, YAML/JSON/SPA boundary, official browser source
full-history drift와 negative pair fixture, bounded required-check graph,
15분 Docker job의 cleanup slack 산술, immutable hash를 기록했다. 현재
호스트에는 Docker CLI가 없어 container health는 실행하지 않았으며, terminal
CI gate가 Compose healthy/Nginx syntax의 실제 PASS 없이는 성공하지 않는다.

## Risks and open questions

- Branch protection은 `CI Foundation / TF-01 required gate`를 required check로
  지정해야 하며, 이 gate가 실제 PostgreSQL/Redis health와 Nginx syntax PASS를
  merge/downstream 진행 전에 강제한다.
- 실제 app/package build와 unit은 TF-02/TF-09 후속 checkpoint 전 성공 기준이 아니다.

## Next action

Reviewer 승인 완료(Blocker 0 / Major 0). TASK-007 TF-02
domain/contracts/migrations로 handoff한다.
