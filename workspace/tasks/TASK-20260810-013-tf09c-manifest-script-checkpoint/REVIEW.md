# Reviewer report

- Reviewer: Reviewer
- Reviewed at: 2026-08-10 Asia/Seoul
- Verdict: Approved
- Summary: Blocker 0 / Major 0 / Minor 0 / Suggestion 0

## Findings

| Severity | Finding | Evidence | Owner | Resolution |
|---|---|---|---|---|
| Major | `TF09C-MAJ-01` API aggregate build가 TF-03 production consumer를 빌드하지 않는다. | 이전 build는 TF-04 leaf만 실행했다. | Backend Developer / TASK-013 manifest single writer | Resolved — standard build가 clean → TF-03 → TF-04 → source/output coverage를 실행하며 독립 clean-copy 재현을 통과했다. |

### TF09C-MAJ-01 reproduction and expected behavior

1. `.git`·cache·`node_modules`·기존 build output을 제외한 clean copy에서 frozen install을 수행한다.
2. `CI=true pnpm --filter @furniture-arrangement/api build`를 실행한다. 명령은 exit 0이다.
3. `find apps/api/.tf04-dist -type f | sort`를 확인한다. auth/feedback/safety/ops 24 modules의 JS/map/declaration 72개만 있고 TF-03 `modules/*` 산출물은 없다.
4. Expected: TF-09-C의 표준 API `build`는 TASK-011/012가 넘긴 현재 production consumer를 모두 빌드하고, 검증 artifact는 실제 aggregate 범위와 일치해야 한다. TF-03이 exact build leaf를 추가로 명시해야 한다면 TASK-013이 임의 명령을 만들지 말고 TASK-011에 보완 요청을 반환한다.

## Re-review verification performed

- actual manifest diff: `apps/api/package.json`만 교정됐으며, `build`는 `clean:build → build:tf03 → build:tf04 → verify:build:coverage`를 실행한다. lock/importer, root/shared/Web manifests, workspace YAML, CI와 source는 TASK-013 교정 범위에서 변경되지 않았다.
- clean copy `/private/tmp/tf09c-review.vhg0yQ`: approved-network normal frozen PASS (274 reused, 0 downloaded), offline frozen PASS (154 ms), workspace discovery 정확히 6개, contracts/domain prerequisite build PASS.
- standard API build: TF-03 current non-test sources 19개/57 artifacts 및 TF-04 current non-test sources 28개/84 artifacts가 각각 `.js`, `.js.map`, `.d.ts` 1:1로 PASS; test artifact 0. TF-04는 concurrent TASK-012 remediation으로 제출 당시 26/78에서 현재 28/84로 변했으며 verifier가 source tree를 매 실행 재귀적으로 읽어 범위를 누락하지 않는다.
- fail-closed negative: `.tf03-dist/drafts/command.js`를 제거하면 verifier가 exact source/output mismatch로 exit 1, 다음 aggregate build가 output을 복원하고 PASS.
- API typecheck PASS (0 diagnostics); aggregate tests PASS (DB 2 files/9, TF-03 5 files/25, TF-04 6 files/52; total 13 files/86).
- SHA-256: `apps/api/package.json` `5528153b…e8f5`, `pnpm-lock.yaml` `45921ddf…d09`, `pnpm-workspace.yaml` `f115eaaa…7007`; `pnpm ignored-builds` explicit deny는 DEC-013의 protobufjs/ssh2/cpu-features 3개로 유지; diff check PASS.

## Original verification performed

- task audit: 최초 제출 상태 `agent_review` 확인; 판정 동기화 뒤 재실행 PASS, `changes_requested` 확인.
- actual manifest/lock diff: `apps/api/package.json`, `apps/web/package.json`, `pnpm-lock.yaml`을 `f393bea^..f393bea`에서 대조했다. root/shared package manifests, `.npmrc`, `pnpm-workspace.yaml`에는 diff가 없고 제출 SHA-256 8개가 모두 일치했다.
- exact dependency: `apps/api` importer와 설치 graph에서 `fastify@5.11.3`, `@fastify/type-provider-typebox@5.2.0`, peer `@sinclair/typebox@0.34.52`를 확인했다. API→Web/UI, Web→API, shared→apps dependency edge는 없다.
- isolated clean install `/private/tmp/furniture-tf09c-review.nEMerl`: sandbox DNS 실패 뒤 승인된 registry 접근으로 normal frozen PASS(274 reused, 0 downloaded), 이어 offline frozen PASS(173 ms). `pnpm --recursive --depth -1 list --json`은 root+5 workspace, 정확히 6개다.
- supply chain: `pnpm-workspace.yaml` SHA `f115eaaa…7007`, DEC-013 `allowBuilds` exact map(`esbuild: true`, `protobufjs/ssh2/cpu-features: false`)을 확인했다. `pnpm ignored-builds`는 자동 ignored 0, explicit denied 3개이며 lock diff에 `requiresBuild` 추가가 없다.
- consumers: contracts build PASS; domain build PASS; API typecheck PASS; API tests PASS(DB 2/9, TF-03 5/25, TF-04 5/41, 총 12 files/75 tests); Web build/typecheck PASS; Web harness PASS(76 assertions). API build 자체는 exit 0이나 `TF09C-MAJ-01` 때문에 affected consumer build acceptance로 인정하지 않았다.
- `git diff --check HEAD^ HEAD -- apps/api/package.json apps/web/package.json pnpm-lock.yaml` — PASS.

## Residual risks

- checkpoint approval only makes the dependencies and scripts available; TASK-011 must still complete its route/injection and quota-consumer verification before it can claim TF-03 completion.
- Concurrent TASK-012 remediation changed the consumed TF-04 source count after the submitted artifact; the standard verifier dynamically checked the current 28-source set, so no stale explicit compiler list was accepted.
- Product source, migration, CI, `docs`, and Figma were not changed by this review.

## Approval checklist

- [x] Blocker 없음
- [x] Major 없음
- [x] 수용 기준 충족
- [x] 잔여 위험과 승인 범위 명시

`TF09C-MAJ-01`은 해소됐다. Blocker 0 / Major 0으로 DEC-012 Reviewer 최종 게이트를 통과해 verdict는 **Approved**다. TASK-013은 `done`으로 동기화하며, 이 checkpoint는 TASK-011 dependency-consuming 검증을 열지만 TASK-014는 TASK-011 승인 전 계속 차단된다.
