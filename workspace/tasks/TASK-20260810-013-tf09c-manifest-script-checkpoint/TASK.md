# TASK-20260810-013: TF-09-C Manifest and script checkpoint

- Status: agent_review
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-011 and TASK-20260810-012 dependency request artifacts, TASK-20260807-008 script handoff
- Blocks: TASK-20260810-011/012 dependency-consuming verification, TASK-20260810-014
- Files owned by this task: root `package.json` scripts, `apps/*/package.json`, `packages/*/package.json`, `pnpm-lock.yaml`, `.npmrc` when explicitly required, this task folder; `pnpm-workspace.yaml`, Turbo/CI/compose, source, shared contracts/domain, `docs/`, Figma excluded

## Goal

TF-03/TF-04의 exact dependency request와 TASK-008 Web package-script handoff를 하나의 직렬 TF-09 checkpoint에서 통합하고, lockfile·fresh normal frozen install·변경 소비자 script evidence를 제공한다.

## Scope

### Included

- package/version/rationale/affected workspace가 명시된 TF-03/04 request와 TASK-008 approved script request만 통합
- pnpm-generated lockfile, approved package scripts, frozen/offline install, affected consumer build/typecheck/test evidence
- manifest/lock/script diff, workspace discovery, dependency direction과 supply-chain build approval evidence

### Excluded

- 제품 source/API/domain/contracts/migration 변경
- `pnpm-workspace.yaml` 변경: DEC-013 temporary ownership은 TASK-009 완료로 종료됐으며 TF-01 foundation owner가 소유한다.
- Turbo/CI/compose, `docs/`, Figma 또는 dependency request에 없는 package/version 변경

## Inputs and decisions

- approved implementation map TF-09, TASK-009 approved checkpoint/DEC-013 ownership return
- TASK-011/012 exact dependency request artifacts (또는 no-request declarations)
- TASK-008 TF-05 Web package script integration handoff
- DEC-011 exact pins, DEC-013 build-script policy boundary, DEC-012

## Deliverables

- serialized manifest/script/lock integration 또는 explicit no-op checkpoint evidence
- updated `artifacts/CHECKPOINT_VERIFICATION.md` and consumer handoff

## Acceptance criteria

- [x] request가 exact package/version/workspace/rationale로 정리돼 있으며 request 밖 manifest/lock/script 변경이 없다.
- [x] Backend Developer만 manifest/lock/package script를 수정하고 TASK-011/012/014는 request만 전달한다.
- [x] fresh normal frozen 및 normal offline frozen install, workspace discovery, affected consumer script evidence를 기록한다. 실행 불가 항목은 PASS로 주장하지 않는다.
- [x] `allowBuilds` 정책은 DEC-013 exact map을 보존하며 새 YAML policy 필요 시 TF-01 foundation owner/Planner로 반환한다.

## Verification

각 request와 manifest/lock importer/script diff를 대조하고, 6 workspace discovery·dependency direction·normal build-script approval·frozen/offline 결과를 Reviewer가 재현 가능하게 기록한다.

## Risks and open questions

- TF-03/04가 서로 다른 시점에 request를 내면 이 task가 둘을 함께 소비할 때까지 각 task는 dependency-consuming verification을 PASS로 주장하지 않는다.
- TASK-014가 새 dependency를 발견하면 이 task를 재개하지 않고 후속 TF-09 checkpoint task를 요청한다. 이 task의 single-writer 완료 범위를 넓히지 않는다.

## Next action

Reviewer가 `artifacts/CHECKPOINT_VERIFICATION.md`의 request-only diff, clean frozen/offline 설치, 6-workspace discovery, dependency direction, 공급망 정책과 소비자 명령을 독립 재현한다. Blocker/Major 0 승인 뒤 TASK-011/012에 dependency/script checkpoint를 반환하고 TASK-014 start gate를 연다.
