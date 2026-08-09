# TASK-20260810-014: TF-06 Web editor and public flows

- Status: done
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

- [x] F1~F5 presentation/reducer surfaces consume published validation and UI semantics without redefining DTO/permission/geometry rules; live route composition remains TF-07 evidence.
- [x] save/conflict/delete/recovery behavior preserves immutable user intent, 409 local state and destructive-object undo in the executable reducer harness.
- [ ] automatic and manual A11Y-01~06 evidence covers stated viewport/zoom matrix and approved UX visual reference (**NOT RUN**; TF-07 browser/AT capture remains).
- [x] manifests/lockfile/scripts and source outside owned Web areas remain unchanged; no new dependency request.
- [x] Figma is read-only reference; implementation follows TASK-002 repository UX/A11Y documents and did not write Figma.

## Verification

`artifacts/TF06_VERIFICATION.md` records the strict TypeScript, Node 24 29-assertion reducer/presentation/controller-source harness and diff check. Browser/AT/manual viewport evidence is explicitly `NOT RUN` and is retained as the TF-07/Reviewer acceptance boundary.

## Risks and open questions

- TF-13 checkpoint가 approved scripts/dependencies를 제공하지 못하면 placeholder scripts를 직접 고치지 않고 checkpoint owner에 반환한다.
- UX visual drift, new component/token, endpoint/contract gap은 implementation 전에 Designer/Backend/Planner handoff로 분리한다.

## Next action

Reviewer approved the resolved `REVIEW.md` `TF06-MAJ-01~03` source/evidence with Blocker 0 / Major 0. TF-07 next owns browser/API composition and AT/viewport/touch/zoom evidence, all still explicitly `NOT RUN`; package export/build integration remains a later TF-09 single-writer checkpoint without a new dependency request.
