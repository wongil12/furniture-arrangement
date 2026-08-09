# TASK-20260810-014: TF-06 Web editor and public flows

- Status: proposed
- Owner: Frontend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260807-008, TASK-20260810-011, TASK-20260810-012, TASK-20260810-013
- Blocks: TF-07 browser/E2E evidence; any post-TF-06 dependency request checkpoint
- Files owned by this task: `apps/web/src/features/` excluding `apps/web/src/features/auth/`, `apps/web/src/components/`, `packages/ui/` excluding manifests, frontend-local tests under these owned areas, this task folder; `apps/web/src/app/`, `apps/web/src/lib/api/`, all manifests/lockfile/package scripts, API/domain/contracts, `docs/`, CI/Figma excluded

## Goal

승인된 UX/Figma와 TF-03/04 endpoint/auth handoff를 소비해 SVG editor, Draft/public comparison, feedback/safety UI를 구현하고 F1~F5 및 접근성 evidence를 제공한다.

## Scope

### Included

- remote/local/transient reducer boundary, immutable save snapshot, 409 preserve, delete undo와 geometry recheck
- editor, public Post/Proposal/Comment comparison, feedback reception, safety/report/withdraw/takedown UI
- F1~F5 integration, automatic accessibility checks, A11Y-01~06 manual evidence at 320/768/1024/1440 and 200/400%
- TASK-008 one-time auth recovery consumption and safe manual retry guidance

### Excluded

- API endpoint/auth/safety implementation, shared contracts/domain, migrations
- manifest/lockfile/package scripts/`.npmrc` 변경 (TF-09 checkpoint only)
- `apps/web/src/app/`, `apps/web/src/lib/api/`, `features/auth/` ownership and Figma write
- TF-07 E2E/browser artifact configuration

## Inputs and decisions

- approved implementation map TF-06, TASK-002 approved UX/Figma handoff
- TASK-008 approved Web foundation/auth recovery handoff
- TASK-011 Draft/publication and TASK-012 auth/safety approved consumer handoffs
- TASK-013 approved manifest/script checkpoint
- DEC-006/007/008/009 and DEC-012

## Deliverables

- editor/public/safety UI and frontend-local verification evidence
- screen/a11y handoff for TF-07 and Reviewer
- exact dependency request or explicit no-request declaration for any post-TF-06 TF-09 checkpoint

## Acceptance criteria

- [ ] F1~F5 flows consume published API/auth contracts without redefining DTO/permission/geometry rules.
- [ ] save/conflict/delete/recovery behavior preserves immutable user intent and follows TASK-008 one-time recovery contract.
- [ ] automatic and manual A11Y-01~06 evidence covers stated viewport/zoom matrix and approved UX visual reference.
- [ ] manifests/lockfile/scripts and source outside owned Web areas remain unchanged; new dependency need is an exact TF-09 request.
- [ ] Figma is read-only reference; visual drift or missing component/token requires Designer handoff rather than direct Figma write.

## Verification

Frontend tests, API-contract integration stubs/actual endpoint evidence, reducer conflict/undo/geometry cases, automated checks and manual viewport/zoom/keyboard/touch/AT captures are retained for Reviewer and TF-07.

## Risks and open questions

- TF-13 checkpoint가 approved scripts/dependencies를 제공하지 못하면 placeholder scripts를 직접 고치지 않고 checkpoint owner에 반환한다.
- UX visual drift, new component/token, endpoint/contract gap은 implementation 전에 Designer/Backend/Planner handoff로 분리한다.

## Next action

TASK-011/012/013 approved handoff 뒤 Frontend Developer가 착수한다. 새 package 필요 시 post-TF-06 TF-09 checkpoint를 요청하고 직접 manifest를 변경하지 않는다.
