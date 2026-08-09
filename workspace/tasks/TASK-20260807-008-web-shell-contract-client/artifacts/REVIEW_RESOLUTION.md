# TASK-008 Reviewer resolution

- Owner: Frontend Developer
- Date: 2026-08-10
- Source review: `../REVIEW.md`
- Status: Remediated; ready for Reviewer recheck

## Resolution matrix

| Finding | Resolution | Executable evidence |
|---|---|---|
| `TF05-MAJ-01` | 선택 필드에 `undefined`를 명시하던 shell/auth/client/error/mock 구성을 조건부 property 생략으로 바꿨다. `RequestInit`도 body/signal이 있을 때만 필드를 추가하고 observer class field는 명시적 union으로 선언했다. 최초 23개 `exactOptionalPropertyTypes` 진단은 모두 해소됐다. | Node 24.14.0 + TypeScript 7.0.2로 root `tsconfig.json`의 전체 strict 옵션을 명시한 15-file no-emit 명령 PASS. 정확한 명령은 `TF05_VERIFICATION.md`에 있다. |
| `TF05-MAJ-02` | `AuthRecoveryStore`가 route/action/input immutable snapshot을 same-window `sessionStorage`에 저장하고 opaque handle만 login URL에 싣는다. 10분 TTL, 256 KiB 상한, safe route, 8-action allowlist, strict record keys, safe-integer/JSON 검증을 적용한다. callback consume은 parse 전 레코드를 삭제하고 `AUTHENTICATED → recovery_ready → RECOVERY_CONSUMED`로 정확히 한 번 복구한다. | 55-assertion harness에서 navigation 뒤 새 store instance 복원, route/action/input, URL 비노출, replay, expiry, corruption, unknown action, oversized payload, 다른 tab storage, 새 browser session, fresh authenticated state를 검증했다. |
| `TF05-MAJ-03` | JSON snapshot은 own data descriptor만 읽고 accessor를 실행하지 않는다. object clone은 null prototype에 non-writable property를 정의한 뒤 freeze하며, arrays는 standard prototype·dense own index만 허용한다. `__proto__`, `constructor`, `prototype`과 getter/setter prototype method names를 모든 깊이에서 거절한다. consume 최외곽도 remove 뒤 모든 runtime 예외를 typed `invalid`로 수렴한다. | 76-assertion harness에서 위험 key 3종, nested/array, getter-like serialized key, abnormal live prototype, object/array accessor, safe null-prototype와 정상 입력을 검증했다. 악성 7종 각각 typed invalid·one-time removal, uncaught 0, Object.prototype pollution 0을 확인했다. |

## Security and lifecycle boundary

- 민감 입력과 intended action은 URL, API observation, log 또는 analytics event에 전달하지 않는다. URL에는 allowlisted `returnTo`와 16~128자 URL-safe opaque recovery handle만 들어간다.
- 저장소는 `localStorage`가 아니라 same-tab page session에 한정된 `sessionStorage`다. 로그인은 같은 창에서 진행하며 다른 tab/새 browser session의 독립 storage에는 복구 레코드가 없다.
- consume은 storage read 직후, JSON parse·TTL·handle·route·action 검증 전에 remove한다. 정상·만료·손상·handle 불일치 모두 재사용할 수 없다.
- payload는 immutable JSON/safe-integer 규칙을 통과해야 하며 256 KiB를 넘으면 저장하지 않는다. storage unavailable/invalid/expired/too-large는 자동 replay 없이 fail closed한다.
- 역직렬화 payload는 own enumerable data property만 허용한다. null-prototype object는 안전한 입력으로 clone/freeze하고, 위험 key·symbol·accessor·비표준 prototype·sparse/extra-property array는 getter 실행이나 prototype assignment 없이 거절한다.
- 로그나 analytics API를 호출하지 않으며 API observer 계약에도 recovery payload 필드가 없다.

## Boundary confirmation

- Manifest, lockfile, shared contracts/domain source, API/DB/provider, Figma를 변경하지 않았다.
- Immutable SHA-256은 최초 handoff와 동일하다.
- TF-06은 `persist` 성공 뒤에만 same-window login으로 이동하고, callback에서 `consume` 결과가 `restored`일 때 route/action/input을 한 번 적용한 직후 `RECOVERY_CONSUMED`를 dispatch한다.
