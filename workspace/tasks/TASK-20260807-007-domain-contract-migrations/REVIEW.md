# TASK-20260807-007 Reviewer remediation re-review

- Reviewer: Reviewer
- Reviewed at: 2026-08-10
- Scope: `TF02-MAJ-01~03` resolution, domain/contracts/SQL boundary changes, PostgreSQL integration executable, CI required dependency graph, verification artifacts and handoff
- Verdict: **Approved**
- Finding count: Blocker 0 / Major 0 / Minor 0 / Suggestion 0
- Product-code changes by Reviewer: none

## Verdict rationale

기존 Major 3건은 모두 해결됐다. TF-02 PostgreSQL 통합 실행은 승인된 Compose의 exact digest-pinned PostgreSQL 18.4 Bookworm 이미지를 단일 기준으로 사용하며, migration forward/replay와 핵심 constraint·deferred trigger·immutable/restricted role 검사를 실행한다. 이 실행은 18분 job 안에서 checkout/setup/install/compile/run/cleanup이 각각 제한되고, 기존 branch-protection 대상인 terminal `TF-01 required gate`가 해당 job의 `success`를 필수로 요구한다.

현재 host에는 container/PostgreSQL runtime이 없어 동적 실행은 여전히 `NOT RUN`이고 PASS로 기록하지 않는다. 그러나 TF-01에서 승인한 동일한 경계처럼, 동적 실행이 성공하지 않으면 기존 terminal gate가 성공할 수 없는 fail-closed required graph이므로 이 태스크 단계에서는 승인 가능하다. 실제 CI 성공은 downstream 변경의 merge gate이며, TF-08의 rollback/restore 증거는 별도 책임으로 유지된다.

가구 폭·깊이 100~10,000 mm 계약도 domain publishability, TypeBox runtime decoder, Snapshot SQL check 세 층에서 일치한다. 독립 재현에서 10,000은 domain/decoder 모두 통과하고 10,001·15,000은 모두 거절됐다.

## Findings

### Blocker

없음.

### Major

없음.

### Minor

없음.

### Suggestion

없음.

## Resolution trace

| 기존 finding | 재검토 판정 | 근거 |
|---|---|---|
| `TF02-MAJ-01` dynamic PostgreSQL 미실행·비게이트 | **Resolved** | `.github/workflows/ci-foundation.yml`의 bounded `TF-02 PostgreSQL contract required check`가 통합 executable을 compile하고 180초 process bound로 실행한다. 기존 `TF-01 required gate`의 `needs`, result env, `success` assertion이 이 job을 포함해 동적 성공 없이는 terminal gate가 통과하지 못한다. |
| `TF02-MAJ-02` floating PostgreSQL 17 | **Resolved** | compiled `approvedPostgresImage()`가 Compose에서 `postgres:18.4-bookworm@sha256:882236b8…fa382`를 읽고 exact 18.4 Bookworm digest pattern 및 static exact-value test로 고정한다. `postgres:17` 참조는 남아 있지 않다. |
| `TF02-MAJ-03` 10,000 mm 상한 누락 | **Resolved** | domain `MAX_ITEM_MM=10_000`, TypeBox `FurnitureDimensionMm(minimum:100, maximum:10_000)`, SQL `BETWEEN 100 AND 10000`이 일치한다. domain 23번째·contracts 5번째·DB static 6번째 test와 integration의 10,001/15,000 insert rejection이 경계를 추적한다. |

## Acceptance and quality trace

| 검토 항목 | 판정 | 근거 |
|---|---|---|
| domain typecheck/build/test | PASS | Vitest 1 file, 23/23; GEO-V1-01~19, HASH-01~04, 10,000-run property와 FR-03 경계 |
| contracts typecheck/build/test | PASS | Vitest 1 file, 5/5; 10,000 accept, 10,001/15,000 reject |
| API DB typecheck/static test | PASS | Vitest 2 files, 6/6; exact image, SQL guard, runner policy |
| integration executable compilation | PASS | CI와 같은 TypeScript emit command가 성공하고 compiled image resolver를 직접 실행함 |
| exact PostgreSQL image | PASS | Compose와 compiled resolver 모두 exact PostgreSQL 18.4 Bookworm digest 일치 |
| dynamic PostgreSQL local execution | NOT RUN / gated | host runtime 부재를 PASS로 오인하지 않음; terminal required gate가 실제 CI success를 강제 |
| CI timeout/final gate | PASS | 18분 job, 단계별 1~4분 제한, install/run outer process bound, `always()` cleanup, terminal gate result assertion |
| OpenAPI diff/browser boundary | PASS | generated diff 일치; bundle audit 249 inputs, 256,357 bytes |
| immutable hashes | PASS | fixture `84be72c…e98`, migration 0001 `5b3c2e9…209e`, 0002 `46ec4b87…bee6`, lock `926c24b8…1121` |
| security/data integrity | PASS | digest pin, read-only workflow permission, pinned actions, DB role/column/immutability executable path 보존 |
| accessibility/performance | N/A | TF-02 domain/contracts/migration 태스크이며 사용자 UI나 runtime performance 변경 없음 |

## Independent verification performed

- root AGENTS, shared context/brief/status/decisions, TASK/TASK handoff, 기존 review, `REVIEW_RESOLUTION.md`, `TF-02_VERIFICATION.md`와 실제 diff를 대조했다.
- domain typecheck/build/test 23/23, contracts typecheck/build/test 5/5, API DB typecheck/static test 6/6, OpenAPI diff와 browser bundle audit를 재실행했다.
- CI와 같은 integration emit command를 재실행하고 compiled resolver가 exact PostgreSQL 18.4 digest를 반환함을 확인했다.
- build 산출물로 10,000/10,001/15,000 mm를 재현해 domain publishability와 runtime decoder가 각각 `true/false/false`로 일치함을 확인했다.
- workflow YAML을 파싱해 TF-02 job name, 18분 job cap, 모든 단계 timeout, SHA-pinned actions, terminal gate dependency/result assertion을 검증했다.
- host에 Docker/Podman/PostgreSQL runtime이 없음을 재확인했으며 동적 PASS나 CI run ID를 주장하지 않았다.
- migration/fixture/lock/workflow hash와 `git diff --check`를 확인했다.
- Reviewer는 제품 코드, SQL, workflow, manifest/lockfile, 승인 docs를 수정하지 않았다.

## Residual boundaries and handoff

- 실제 PostgreSQL dynamic PASS는 required CI가 실행될 때 생성된다. 성공하지 않거나 skipped/cancelled이면 `TF-01 required gate`도 실패하므로 downstream merge가 허용돼서는 안 된다.
- TF-08은 MIG-05~09 compatibility, rollback, backup/restore와 release evidence를 계속 소유한다.
- TF-10은 승인되지 않은 `PUB-*`/`TX-*` catalog gap을 완료해야 하며 TF-03 acceptance에서 미정 ID를 사용하면 안 된다.
- TASK-007의 `.github/workflows/ci-foundation.yml` 임시 single-writer 권한은 이 승인으로 종료되며 즉시 TASK-006/TF-01 foundation ownership으로 반환한다.

## Final gate

- Reviewer verdict: **Approved — Blocker 0 / Major 0**
- TASK-007: Reviewer gate 통과 후 `approved`를 거쳐 `done`으로 동기화
- Downstream: TF-03/04/05/10 handoff 가능
- Workflow ownership: TASK-006/TF-01 foundation owner로 반환
