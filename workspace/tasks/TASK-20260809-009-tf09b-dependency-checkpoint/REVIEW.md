# TASK-20260809-009 Reviewer remediation re-review

- Reviewer: Reviewer
- Reviewed at: 2026-08-09
- Scope: DEC-013, TF09B-MAJ-01 remediation, exact request/manifests/lock/exports/scripts, `pnpm-workspace.yaml` allowBuilds policy and ownership return, TASK-007 consumer handoff
- Verdict: **Approved**
- Finding count: Blocker 0 / Major 0 / Minor 0 / Suggestion 0
- Product-code changes by Reviewer: none

## Verdict rationale

TF09B-MAJ-01은 해소됐다. DEC-013이 remediation 기간에만 `pnpm-workspace.yaml`의 `allowBuilds` map을 TASK-009 Backend single writer에게 넘겼고, 실제 변경은 `esbuild: true`, `protobufjs: false`, `ssh2: false`, `cpu-features: false` 네 exact entry뿐이다. package globs, `engineStrict`, `strictPeerDependencies`, manifests, lockfile, `.npmrc`, CI/Turbo/Compose와 제품 source는 변경되지 않았다.

별도 no-`node_modules` workspace의 normal frozen install은 esbuild postinstall을 실행해 1.4초에 PASS했고, 같은 workspace의 normal offline frozen도 231ms에 PASS했다. 자동 미결정 build는 없고 세 transitive만 명시 차단됐으며 esbuild binary는 정확히 `0.28.2`다. Reviewer의 current workspace 재실행도 normal frozen 314ms, normal offline 308ms, esbuild `0.28.2`, six workspace, root TypeScript 및 five-package/ten-task Turbo dry graph를 통과했다. `node_modules/.modules.yaml`의 `pendingBuilds`는 빈 배열이고 applied allowBuilds map과 checked-in map이 일치한다.

기존 13 dependency rows, 세 lock importer, conditional exports/scripts, dependency direction 및 immutable hashes도 회귀가 없다. 따라서 Blocker/Major가 없으며 TASK-009을 승인한다. 이 승인으로 DEC-013 임시 YAML 소유권은 종료되어 TASK-006/TF-01 foundation owner에게 반환할 수 있고, TASK-007은 dependency-consuming source/SQL 구현과 실제 export/build/typecheck/test 검증을 재개할 수 있다.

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

| 기존 항목 | 재검토 판정 | 근거 |
|---|---|---|
| TF09B-MAJ-01 fresh normal install/build policy | **Resolved** | DEC-013 exact allow/deny map, fresh normal/offline frozen PASS, automatic unresolved build 0, esbuild postinstall/binary PASS |

## Acceptance and quality trace

| 검토 항목 | 판정 | 근거 |
|---|---|---|
| DEC-013 policy exactness | PASS | `DEC013_POLICY_EXACT`; true 1개/false 3개, wildcard·global ignore·중복 policy 없음 |
| fresh normal frozen install | PASS | no-`node_modules` separate workspace, 225 packages, esbuild postinstall Done, 1.4s |
| normal frozen offline install | PASS | fresh verification workspace 231ms; Reviewer current workspace 308ms |
| unresolved build state | PASS | fresh `pnpm ignored-builds` automatic `None`; current modules `pendingBuilds: []` |
| explicit denied builds | PASS | `protobufjs`, `ssh2`, `cpu-features`만 explicit false로 고정 |
| required build | PASS | esbuild postinstall 허용, executable `0.28.2` |
| 13 dependency request rows | PASS | workspace/kind/exact version가 세 manifests와 일치 |
| lock importers/resolution | PASS | 13 importer specifier/resolved base version exact; lock hash `926c24b8...31121` 불변 |
| conditional exports | PASS (manifest) | contracts `./browser`/`./server`/`./test`, domain `./browser`/`./test`; root export 없음; `types`+ESM `import` dist targets |
| scripts | PASS (checkpoint declaration) | shared real commands와 contracts OpenAPI/bundle, API TF-02 DB commands exact; absent source 성공 주장 없음 |
| consumer execution | DEFERRED / accepted handoff | 실제 source/export/build/test는 TASK-007 소유이며 본 승인 뒤 재개 |
| workspace discovery | PASS | root + five workspaces, total six |
| TypeScript/Turbo CI parse | PASS | root `tsc --noEmit`; five packages and ten lint/typecheck dry tasks |
| dependency direction | PASS | Web→contracts/domain/ui, API→contracts/domain 보존; domain runtime dependency 없음; contracts runtime은 TypeBox만 사용 |
| immutable hashes | PASS | root/Web/UI manifests, three changed manifests, lock 및 `.npmrc`가 remediation 전 hash 유지 |
| YAML hash/boundary | PASS | baseline `293b6121...3b5` → policy-only `f115eaaa...007`; 다른 YAML 설정 불변 |
| security/data integrity | PASS | lifecycle allow 1/deny 3 최소 권한; provider secret/product/schema/auth 변경 없음 |
| accessibility/performance | N/A | dependency checkpoint이며 제품 UI/runtime 범위 아님 |

## Independent verification performed

- root AGENTS, shared context/status/DEC-013, TASK-006/007/009 TASK·HANDOFF·artifacts와 actual files를 대조했다.
- YAML assertion으로 checked-in `allowBuilds`가 DEC-013 exact map이고 package globs/strict flags가 보존됨을 확인했다.
- normal frozen, normal frozen offline, esbuild version, six-workspace discovery, root TypeScript와 Turbo dry graph를 재실행했다.
- current pnpm modules metadata에서 `pendingBuilds: []`와 applied map 일치를 확인하고 `pnpm ignored-builds`의 explicit denied 3개를 대조했다.
- manifests/lock/workspace/`.npmrc` SHA-256을 artifact와 재대조했다.
- fresh no-`node_modules` execution은 remediation artifact의 bounded command/output과 exact copied input hashes를 검토했다. Current workspace는 warmed 상태이므로 fresh 증거로 오인하지 않았다.
- `.git` metadata가 없는 workspace이므로 TASK-005/006 checkpoint와 recorded before/after hashes로 변경 경계를 확인했다.
- Reviewer는 이 `REVIEW.md` 외 manifest, lockfile, workspace config, TASK/HANDOFF/artifact, shared STATUS/DECISIONS/INDEX, 제품 코드와 docs를 수정하지 않았다.

## Final gate and ownership return

- Reviewer verdict: **Approved — Blocker 0 / Major 0**
- TASK-009: Reviewer gate passed; `approved`/`done` 전환 가능
- `pnpm-workspace.yaml`: DEC-013 temporary TASK-009 ownership 종료; 완료 handoff에서 **TASK-006/TF-01 foundation owner로 반환**
- TASK-009/TASK-007: 이후 workspace-policy 수정 금지; 새 policy 변경은 foundation/TF-09 single-writer gate로 반환
- TASK-007: **dependency-consuming implementation/verification 재개 가능**
