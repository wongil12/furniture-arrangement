# TASK-20260807-008: TF-05 Web shell and contract client

- Status: done
- Owner: Frontend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-07
- Updated: 2026-08-10
- Depends on: TASK-20260807-007, TASK-20260807-002 approved UX handoff
- Blocks: TF-06 Web editor/public flows
- Files owned: `apps/web/src/app/`, `apps/web/src/lib/api/`, `apps/web/src/features/auth/`, this task folder; all manifests excluded

## Goal

승인된 TF-05에 따라 UX handoff를 소비하는 비시각 Web shell, browser-safe typed contract client, auth/error/recovery state와 reducer spike/test harness를 만든다.

## Scope

### Included

- route shell, browser runtime decoder와 typed API client
- auth/session expiry/CSRF/returnTo/error recovery state
- local reducer spike, idempotency intent manager, mock/test harness
- safe UI/observability for malformed DTO and defined 401/403/404/409/422/429/503 states

### Excluded

- app/package manifest·root scripts·lockfile 변경(TF-09 single writer)
- final tokens/layout/screenshots, SVG editor/public/safety screens(TF-06)
- API/domain/DB/provider implementation과 Figma write

## Inputs and decisions

- `docs/architecture/IMPLEMENTATION_TASK_MAP.md` TF-05
- TASK-007 contract/domain consumer handoff 및 TF-09 manifest checkpoint
- TASK-002 Reviewer-approved UX/Figma handoff와 Designer visual reference

## Deliverables

- browser contract client/error/auth state 구현과 unit/component evidence
- TF-06이 소비할 idempotency/returnTo/decoder handoff

## Acceptance criteria

- [x] TASK-007 contract export/runtime decoder handoff와 TASK-002 approved UX handoff를 입력으로 받는다.
- [x] malformed/unknown DTO가 requestId 기반 safe UI/observability로 수렴한다.
- [x] 401/403/404/409/422/429/503, session expiry, CSRF, returnTo와 입력 보존 행동을 검증한다.
- [x] user intent별 Idempotency-Key snapshot/retry lifecycle을 test harness로 검증한다.
- [x] browser bundle에 DB/provider/Node-only export가 없음을 확인한다.
- [x] manifest/lockfile/final visual layout/Figma write를 변경하지 않는다.

## Verification

- root TypeScript 7 전체 strict profile no-emit: PASS — `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `isolatedModules`, `skipLibCheck:false` 포함.
- executable mock/browser contract-auth harness: PASS, 76 assertions. 로그인 복구와 함께 dangerous key/prototype/accessor/nested/array corruption의 typed invalid, uncaught 0, one-time removal을 포함한다.
- 3개 production entry browser bundle/metafile audit: PASS, 262 inputs / 284,694 bytes split output; API·DB·server/test export 없음.
- TASK-007 regression: contracts 5/5, domain 23/23, approved browser bundle audit PASS.
- 상세 재현 근거: `artifacts/TF05_VERIFICATION.md`; Major 해결 추적: `artifacts/REVIEW_RESOLUTION.md`.
- Reviewer remediation recheck의 `TF05-MAJ-01~02` resolved를 유지하고 `TF05-MAJ-03` remediation evidence를 `artifacts/REVIEW_RESOLUTION.md`에 추가했다.

## Risks and open questions

- `apps/web/package.json`의 TF-09 소유 script는 아직 `NOT_IMPLEMENTED` placeholder다. 이 태스크는 manifest를 변경하지 않고 직접 pinned-runtime 명령으로 증빙했으며 TF-05/06 뒤 TF-09 checkpoint가 package script를 통합한다.
- cross-navigation recovery는 same-window `sessionStorage`, 10분 TTL, 256 KiB 상한, opaque handle과 action allowlist로 제한한다. 저장 불가·초과·만료·손상은 입력을 임의 재생하지 않고 fail closed하므로 TF-06은 사용자에게 안전한 수동 재시도 안내를 제공해야 한다.
- 실제 API endpoint 통합과 React/Vite 화면, final visual tokens/layout/screenshots, SVG editor/public/safety flows는 TF-03/04 및 TF-06/07 범위다.

## Next action

Reviewer 최종 승인 완료(Blocker 0 / Major 0, 기존 Major 3건 resolved). TF-06은 승인된 Web foundation/auth recovery 계약을 소비하고, TF-09 manifest single writer는 placeholder scripts 통합 checkpoint를 진행할 수 있다.
