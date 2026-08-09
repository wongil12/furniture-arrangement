# TASK-20260810-016: TF-07 Browser, API integration, and accessibility evidence

- Status: blocked
- Owner: Frontend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-014
- Blocks: TF-08 release readiness
- Files owned by this task: `tests/e2e/`, browser-test configuration under `tests/`, TASK-016 folder; app/API/UI source, manifests/lockfile, CI, docs and Figma excluded

## Goal

승인된 TF-03~06을 실제 브라우저/API 흐름으로 검증하고 viewport·zoom·keyboard·touch·자동/수동 접근성 증거를 만든다.

## Scope

### Included

- Draft 작성·저장·409 복구·게시, Comment/Proposal/비교/feedback/safety 핵심 흐름
- 320/768/1024/1440 viewport, 200/400% zoom, keyboard/focus/touch semantics
- browser/API fixtures, 자동 접근성 검사와 수동 증거 인덱스

### Excluded

- 제품 source/API/contracts/domain/migration 수정
- manifest/lockfile/CI/docs/Figma 수정; 새 dependency는 후속 TF-09 request만 작성
- production deployment, backup/restore/runbook(TF-08)

## Inputs and decisions

- TASK-002 UX/A11Y/Figma read-only handoff
- TASK-008/011/012/013/014 approved handoffs
- DEC-006~009, DEC-012, DEC-014

## Deliverables

- reproducible browser/API E2E suite and evidence index
- viewport/zoom/input/a11y result matrix
- TF-08 release-readiness handoff and exact dependency request or no-request declaration

## Acceptance criteria

- [ ] F1~F5 critical flows run against composed browser/API fixtures without redefining contracts. (**BLOCKED**: browser runner and composed Web/API fixture are absent.)
- [ ] keyboard, focus, touch, live-region and comparison text fallback pass. (**BLOCKED**: executable fixture is present, but cannot be run against a composed application.)
- [ ] 320/768/1024/1440 and 200/400% evidence is recorded; NOT RUN is never reported as PASS. (**BLOCKED**: matrix/configuration present; no actual browser capture.)
- [ ] manifests/lock/source outside ownership remain unchanged; dependency needs are requests only.

## Verification

Installed Chrome lacks a project browser driver and the application lacks a composed Web/API fixture lifecycle. `tests/e2e/` contains the dependency-free contract, local API boundary runner, and deferred browser fixture; `artifacts/DEPENDENCY_REQUEST.md` records the exact single-writer request. No final acceptance is claimed.

## Risks and open questions

- Existing manifests may not expose a browser runner; request-only TF-09 checkpoint may be necessary.
- Manual AT evidence requires an available browser and accessibility inspection surface.

## Next action

TF-09 must action the dependency request and Web/API owners must provide the composed fixture lifecycle. Frontend then runs `tests/e2e/tf07-browser.fixture.spec.ts`, collects capture/AT evidence, and returns to Reviewer.
