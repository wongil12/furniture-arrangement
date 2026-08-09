# TASK-20260807-008: TF-05 Web shell and contract client

- Status: proposed
- Owner: Frontend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-07
- Updated: 2026-08-07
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
- TASK-002 Gmail approved UX handoff와 Designer visual reference

## Deliverables

- browser contract client/error/auth state 구현과 unit/component evidence
- TF-06이 소비할 idempotency/returnTo/decoder handoff

## Acceptance criteria

- [ ] TASK-007 contract export/runtime decoder handoff와 TASK-002 approved UX handoff를 입력으로 받는다.
- [ ] malformed/unknown DTO가 requestId 기반 safe UI/observability로 수렴한다.
- [ ] 401/403/404/409/422/429/503, session expiry, CSRF, returnTo와 입력 보존 행동을 검증한다.
- [ ] user intent별 Idempotency-Key snapshot/retry lifecycle을 test harness로 검증한다.
- [ ] browser bundle에 DB/provider/Node-only export가 없음을 확인한다.
- [ ] manifest/lockfile/final visual layout/Figma write를 변경하지 않는다.

## Verification

TASK-007 및 UX handoff 뒤 contract client unit/component tests, browser bundle audit, error/recovery state evidence를 확인한다.

## Risks and open questions

- TASK-002 explicit UX handoff가 없으면 이 태스크는 proposed/blocked를 유지한다.
- final visual tokens/layout/screenshots와 full editor flows는 TF-06 범위다.

## Next action

TASK-007 완료, TF-09 checkpoint, TASK-002 approved UX handoff가 모두 충족된 뒤 Frontend Developer가 착수 여부를 확인한다.
