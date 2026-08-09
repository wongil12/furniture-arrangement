# Frontend feasibility review

- Task: `TASK-20260807-004-technical-foundation`
- Reviewer role: Frontend Developer
- Review status: Passed after re-review
- Review target: `TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`
- Constraint: 승인된 제품·도메인·API 계약을 변경하지 않으며 제품 코드를 구현하지 않는다.

## 1. 검토 기준

- 제품: `docs/product/REQUIREMENTS.md` FR-01~15, FR-20과 NFR-01~04/06/07, `USER_FLOWS.md` F1~F5
- 도메인·API: `docs/architecture/DOMAIN_MODEL.md`, `AUTHORIZATION_MATRIX.md`, `SAFETY_OPERATIONS.md`, `docs/api/API_CONTRACT.md`, `TEST_CONTRACT.md`
- 공유 결정: DEC-002~009
- UX 참고: TASK-002의 `UX_SPEC.md`, `ACCESSIBILITY_SPEC.md`, `SCREEN_INVENTORY.md`
- Figma 상태: 파일만 생성됐고 핵심 프레임은 미작성이다. 저장소 Markdown 명세는 읽기 가능한 구현 기준이지만 TASK-002는 여전히 `blocked`이며 Frontend 구현을 막는다고 명시돼 있다.

## 2. 판정 척도

- Blocker: 현재 선택으로 승인된 P0 계약을 구현하거나 필수 사용자 흐름을 검증할 수 없다.
- Major: 구현은 가능하지만 책임·경계·시험·게이트가 불명확해 높은 회귀 또는 재작업 위험이 있다.
- Minor: 구현 착수 전 보완하면 좋은 명료성·운영성 문제다.
- Pass: 근거와 소유권, 검증 방법이 구현 태스크까지 추적된다.

## 3. 사전 체크리스트

### A. 웹 런타임과 렌더링 경계

- [ ] 지원 브라우저와 최소 버전, Node/package manager 버전이 고정되어 재현 가능한 로컬·CI 환경을 만든다.
- [ ] 공개 Post/Proposal/Comparison GET과 인증 Draft/쓰기 화면의 렌더링·캐시 경계가 404 존재 은닉 및 `Cache-Control: no-store` 계약을 약화하지 않는다.
- [ ] 쿠키 세션을 선택하면 same-origin API, CSRF token 전달·갱신, 401 로그인 복귀 `returnTo`와 메모리 입력 보존 책임이 정의된다.
- [ ] 개발/테스트/preview/production 환경 변수는 공개 가능한 값과 server-only secret을 구분하고 브라우저 bundle로 secret이 노출되지 않는다.
- [ ] 320/768/1024/1440 viewport, 200/400% 확대, safe area와 모바일 키보드를 검증할 렌더·브라우저 시험 환경이 있다.
- [ ] Canvas/DOM 혼합 UI가 SSR/hydration에 의존한다면 client-only 측정·입력 처리 경계와 hydration mismatch 방지가 설명된다.

### B. 상태, geometry, Canvas

- [ ] 서버 DTO/cache 상태와 편집 중 로컬 document/UI 상태를 분리한다. Draft `clean/dirty/saving/saved/invalid/save failed/409/session expired`, 선택, camera, delete undo를 서로 덮어쓰지 않는다.
- [ ] `PUT /drafts/{id}` complete replacement와 `expectedRevision`을 기준으로 저장 직전 immutable payload snapshot을 만들며, 진행 중 입력이 성공 응답으로 유실되지 않는다.
- [ ] 409에서 로컬 입력을 유지하고 최신본 조회·재열기만 제공하며 자동 병합을 만들지 않는다.
- [ ] 삭제 confirm/10초 단일 undo/저장 성공·다음 삭제·route 이탈 expiry, 초점 fallback, full geometry 재검증을 단일 editor state transition으로 설계한다.
- [ ] geometry는 정수 mm, checked-safe arithmetic, 반개방 사각형, 90/270 점유 크기 교환, same-wall keep-clear 중첩 규칙을 계약 그대로 구현한다.
- [ ] `packages/domain` 또는 단일 geometry engine의 소유자와 `apps/web` 의존 방향이 명시되며 Backend 공통 GEO-V1-01~19 fixture/checksum을 그대로 소비한다.
- [ ] pointer/touch/keyboard/property 입력은 모두 같은 reducer/command와 validation 경로를 거친다. camera zoom/pan은 저장 payload와 분리한다.
- [ ] 서버 `ValidationSummary`를 권위 있는 저장 결과로 받아들이되 즉시 피드백용 client validation과 stable ID/code mapping을 유지한다.
- [ ] v1 decoder와 unknown version 실패 경계가 있으며 R3-A v2/R4-A는 P0 bundle/route/UI에 숨은 기능으로 노출하지 않는다.

### C. 접근성 검증

- [ ] Canvas 밖 가구 목록·Inspector·issue summary·비교 table이 동등한 값 판독과 이동/회전 조작을 제공한다.
- [ ] 의미 구조, focus order, dialog focus trap/return, tabs/menu pattern, 404 단일 문구, live region throttle이 컴포넌트 계약으로 추적된다.
- [ ] 자동 접근성 검사는 semantic/label/aria 연결, axe 계열 규칙, keyboard smoke, 320px overflow, contrast token을 포함한다.
- [ ] Playwright 등 실제 브라우저 E2E가 키보드 10/100mm 이동, Escape 취소, 삭제 focus fallback/undo, compact tab, 409 입력 보존을 검증한다.
- [ ] A11Y-01~06 중 screen reader 발표, touch drag/pan, 200/400% zoom, OS keyboard/sticky action 등 자동화 불가능한 항목은 수동 시험표·지원 기기/브라우저·증거 형식이 있다.
- [ ] 44×44 CSS px 터치 핵심 타깃과 reduced motion을 시각 회귀/브라우저 테스트에서 검증한다.

### D. Contract client와 오류/멱등 처리

- [ ] `packages/contracts` 생성물의 단일 소유자, OpenAPI 또는 schema 원본, codegen/수동 타입 전략, drift 검사가 정해진다.
- [ ] 브라우저 client는 success/list/error envelope와 discriminated `ACTIVE_DRAFT|PUBLISHED_DRAFT`, UTC RFC3339, opaque cursor를 런타임에서 안전하게 decode한다.
- [ ] enum/geometry version 미지원, invalid DTO, malformed success는 조용히 캐스팅하지 않고 안전한 UI 오류와 관측 이벤트로 수렴한다.
- [ ] 401/403/404/409/422/429/503를 화면별 복구 행동으로 매핑하고 `requestId`, `Retry-After`, safe current revision/FeedbackView를 보존한다.
- [ ] Idempotency-Key는 사용자 의도 1회마다 생성하고 네트워크 재시도에는 같은 key와 정규화 payload snapshot을 재사용하며 새 의도에는 새 key를 쓴다.
- [ ] `ALREADY_PUBLISHED`, `ALREADY_WITHDRAWN`, Feedback `NO_CHANGE`, stale status 409를 일반 오류와 구분한다.
- [ ] CSRF token, cookie, challenge token, withdraw OTHER note, Comment/Proposal body를 client log/analytics에 넣지 않는다.
- [ ] Draft cursor는 client에서 해석·재정렬하지 않고 같은 cursor chain과 새로고침을 구분한다. 댓글/Proposal 상태 filter는 생성 시간 순서를 바꾸지 않는다.

### E. E2E, CI, 품질 게이트

- [ ] 단위: geometry reducer/validator, text code-point count, state machine, DTO/error mapper, idempotency intent manager.
- [ ] 계약: 공유 GEO-V1 fixture/checksum, API response/error snapshots, unsupported version, discriminated list DTO.
- [ ] 컴포넌트/통합: S-01~S-25 필수 상태, 특히 partial loading, 401/404/409/422/429/503, publish/withdraw/report/Feedback.
- [ ] E2E: TEST_CONTRACT의 제품 E2E-01~11 또는 동등한 명시 ID를 F1~F5와 A11Y-01~06에 매핑한다.
- [ ] 실제 API/DB를 쓰는 최소 cross-stack E2E와 frontend mock 기반 빠른 suite의 책임을 분리한다. mock handler가 승인 계약에서 drift하지 않게 한다.
- [ ] CI 단계는 install lockfile 검증, format/lint, typecheck, unit, component, contract, browser E2E, accessibility, build를 포함하고 실패를 우회하지 않는다.
- [ ] browser matrix와 시각 회귀 baseline 승인 주체, flaky/skip 허용 기준, artifact 보존 기간을 정의한다.
- [ ] PR과 main/배포 전 게이트, preview 환경의 인증 callback/same-origin/CSRF 구성, 배포 rollback 검증이 구현 태스크에 배정된다.

### F. 파일 소유권과 구현 순서

- [ ] `apps/web`, `packages/ui`, `packages/contracts`, `packages/domain`, `tests/e2e`의 단일 파일 소유자가 태스크별로 명시된다.
- [ ] 공유 `packages/contracts`/`packages/domain` 변경은 한 태스크의 단일 역할이 소유하고 승인 계약 변경은 DECISIONS 제안/Reviewer handoff를 거친다.
- [ ] 기반 순서는 workspace/tooling → contracts/domain fixture → web shell/auth client → editor state/geometry → Draft → Post/Comment → Proposal/Comparison → Feedback/safety → cross-stack E2E로 의존성이 표현된다.
- [ ] Frontend가 Backend 배포를 기다리지 않고 계약 fixture/mock로 개발하되, 실제 API 통합 게이트 없이는 완료 처리하지 않는다.

### G. Figma blocker와 구현 게이트

- [ ] TASK-002의 `blocked` 상태가 구현 태스크 선행조건에 반영된다.
- [ ] Markdown UX/A11Y 명세로 착수 가능한 비시각 기반 작업과 Figma 핵심 프레임 승인 뒤에만 착수할 시각 구현을 구분한다.
- [ ] Figma 전에도 가능한 범위: tooling, contract client, geometry engine/fixture, headless editor state, semantic primitive spike, mock/E2E harness.
- [ ] Figma 전에는 보류할 범위: 최종 토큰/색/타이포, responsive layout polish, Canvas/keep-clear 시각 언어, dialog/sheet 상세 시각, screenshot baseline 승인.
- [ ] Figma 쓰기/수정은 Designer에게 handoff하며 Frontend는 읽기 참조만 한다.
- [ ] Figma가 장기 차단될 경우 Markdown 명세만으로 시각 구현을 승인할지에 대한 명시적 Planner/Designer/Reviewer 결정 없이는 임의 우회하지 않는다.

## 4. Planner 초안 검토 결과

### 확인된 강점

- React + Vite SPA와 SVG `viewBox` 렌더러는 방 1개·가구 20개인 P0에 충분하며 DOM 목록/Inspector를 canonical interaction으로 둔 선택도 접근성 명세와 맞는다.
- same-origin `/api`, opaque server session, CSRF custom header, secret의 browser bundle 차단 방향은 승인된 인증 계약과 양립한다.
- Backend가 `packages/contracts`와 `packages/domain`을 한 태스크에서 단일 소유하고 Frontend가 review/check-only consumer가 되는 순서는 공유 파일 충돌을 피한다.
- PostgreSQL 기반 cursor membership snapshot과 공통 GEO-V1 fixture/checksum handoff는 Draft 목록 및 FE/BE geometry parity를 구현할 수 있다.
- Vitest/Testing Library/Playwright/Testcontainers 계층과 F1~F5/E2E-01~11 추적 방향은 적절하다.

| ID | Severity | 영역 | 발견 사항 | 요구사항/계약 근거 | 필요한 변경 또는 구현 게이트 |
|---|---|---|---|---|---|
| FE-MAJ-01 | Major | contract client / browser packaging | `packages/contracts`는 TypeBox/JSON Schema source와 client type source를 함께 맡지만, 브라우저가 가져올 export와 API 응답 runtime decode 경계가 정의되지 않았다. TypeScript typecheck만으로는 discriminated Draft item, error envelope, geometry version 불일치를 안전하게 잡을 수 없고, `packages/contracts ─► 없음`과 TypeBox adapter 설명도 모호하다. `packages/domain`에는 geometry/text/hash/fixture generator가 함께 있어 Node 전용 crypto·fixture code가 Web bundle에 들어갈 위험도 남는다. | API 1.2~2.4/3절, NFR-04/07, UX 5.3/14.8, TF-05 generated contract check | TF-02/05에 browser-safe subpath exports를 명시한다. 예: type-only DTO, runtime decoder, server schema/adapter, fixture/test export를 분리하고 browser export에는 Node/DB/provider 의존을 금지한다. success/list/error 및 version/kind를 runtime decode하고 unknown/malformed data를 safe error+requestId/observability로 수렴하는 contract tests와 bundle audit를 TF-05 완료 조건에 추가한다. JSON int64는 적어도 `Number.isSafeInteger` 경계를 검사한다. |
| FE-MAJ-02 | Major | editor state / geometry / retry | 기술안은 `server-state`, `auth/error/state boundary`만 언급하고 Draft/Proposal 편집 상태 모델과 요청 수명주기를 정하지 않았다. 원격 query cache가 dirty document를 덮지 않게 하는 경계, 저장 중 payload snapshot 뒤 추가 입력, 409 로컬 보존, 삭제 confirm/10초 undo/geometry 재검증, 사용자 의도별 Idempotency-Key 생성·동일 payload 재시도의 일관된 command model이 TF-05/06 완료 조건에서 빠져 있다. | FR-02/04/05/12/14, E2E-01/03/04/06, UX 5.4/5.7~5.9, A11Y 4/6~8 | TF-05 또는 별도 선행 Frontend 태스크에 `remote resource state ↔ local editor document/UI state ↔ transient interaction/camera state` 경계를 정의한다. framework 선택 여부와 무관하게 reducer/command 상태 전이, immutable request snapshot, save response reconciliation, idempotency intent manager를 구현·단위 시험하는 완료 조건을 추가한다. 모든 pointer/touch/keyboard/property command와 삭제/undo는 같은 pure geometry validator를 거쳐야 한다. |
| FE-MAJ-03 | Major | accessibility / browser evidence | CI의 `a11y smoke`와 TF-06의 포괄적인 “F1~F5 UX/a11y tests”만으로는 TASK-002가 반드시 수동 검증하라고 한 A11Y-01~06을 충족하지 못한다. 실제 screen reader 발표 순서, live-region 중복/throttle, 삭제 뒤 초점 fallback, touch drag/pan, OS keyboard+sticky action, 200/400% zoom, destructive dialog 이해도와 지원 browser/AT matrix 및 증거 형식이 없다. | FR-13/14, NFR-03, ROADMAP 3A/4, ACCESSIBILITY_SPEC 12~13 | TF-06에 자동 검증(semantic/axe/keyboard/320 overflow/target size/reduced motion)과 수동 검증을 분리한 test matrix를 추가한다. A11Y-01~06 각각에 브라우저·OS·screen reader/기기, 절차, 기대 발표/초점, 캡처·기록 위치, Reviewer handoff를 지정한다. 320/768/1024뿐 아니라 1440, 200/400% zoom과 모바일 키보드도 완료 조건에 포함한다. |
| FE-MAJ-04 | Major | Figma implementation gate | 구현 맵은 TASK-002의 Figma blocker를 TF-06 visual sign-off로만 좁히고 TF-01~05는 진행 가능하다고 선언하지만, TASK-002의 현재 `Blocks`는 “Frontend 구현” 전체이며 명시적 부분 착수 handoff가 없다. 특히 TF-05 범위의 `UI tokens`와 route shell은 최종 타이포·색·layout 결정을 선점할 수 있다. “Figma visual sign-off or explicit blocked evidence”는 완료 조건이 아니라 미완료를 증빙하고도 끝낼 수 있는 표현이다. | TASK-002 `TASK.md` Blocker/Next action, FIGMA_INDEX Current blocker, AGENTS Figma read-only 정책, TASK-004 risk | Planner/Designer/Reviewer가 부분 착수 범위를 명시적으로 handoff하기 전에는 기존 TASK-002 gate를 유지한다. 허용한다면 TF-05를 비시각 scaffold/contract client/auth/error state/test harness 및 semantic primitive spike로 제한하고 final tokens/layout/screenshot baseline은 제외한다. TF-06 완료는 Figma 핵심 프레임 handoff+visual sign-off를 필수로 하며, Figma 미해결 시 `blocked`로 남긴다. Frontend의 Figma 쓰기는 계속 금지한다. |
| FE-MAJ-05 | Major | E2E/CI ownership | TF-07을 Frontend 단일 소유로 두면서 `tests/performance`, `scripts/verify-*`, PERF-01~06, backup/restore, migration/rollback까지 맡겼다. 그러나 TF-01 Backend가 `scripts/`와 CI/infra를 이미 소유하고, API load·DB migration/backup evidence는 Backend 산출물이다. 같은 파일과 완료 책임이 역할·태스크 사이에서 겹친다. | AGENTS 역할/파일 소유, TASK-004 acceptance ownership conflict 없음, TEST_CONTRACT 1/14/16 | TF-07을 (a) Frontend 소유 `tests/e2e`/browser accessibility/cross-stack scenario orchestration과 (b) Backend 소유 `tests/performance`/migration/backup/restore 및 관련 `scripts`로 분리하거나, TF-07을 orchestration-only로 두고 Backend handoff 산출물을 명시한다. `scripts/verify-*`는 TF-01/Backend 또는 별도 단일 소유자로 고정하고 양쪽이 동시에 수정하지 않게 한다. 최종 Reviewer가 두 증거를 합친다. |
| FE-MIN-01 | Minor | reproducible runtime | “Node patch는 lockfile에 고정”이라고 했지만 pnpm lockfile은 Node 버전을 고정하지 않는다. pnpm/Turbo/브라우저 최소 버전도 아직 없다. | TECHNICAL_FOUNDATION 2/6절, TASK-004 CI 재현성 | TF-01 완료 조건에 Node patch pin(`engines`+Corepack 및 `.node-version`/동등 도구), pnpm/Turbo exact version, 지원 browser matrix를 추가한다. |
| FE-MIN-02 | Minor | SPA deploy / public URL | static Web 배포에서 `/posts/...`, nested Proposal/Comparison, OIDC return route의 history fallback과 `/api` 제외 rewrite가 명시되지 않았다. deep link가 CDN 404 또는 `index.html`로 API를 가로채면 공개 안정 URL·인증 복귀가 깨진다. | FR-01/07/10/11/14, USER_FLOWS F2~F4, TECHNICAL_FOUNDATION 2/5절 | TF-01/05에 SPA fallback은 Web route에만 적용하고 `/api/*`·OIDC callback/static asset은 별도 처리하는 hosting smoke test를 추가한다. 새로고침·직접 URL·404 존재 은닉·로그인 복귀를 preview/prod-like 환경에서 검증한다. |

## 5. Frontend 최종 판정

- 최초 판정: Changes requested — Blocker 0 / Major 5 / Minor 2
- 최초 구현 착수 권고: FE-MAJ-01~05가 반영되기 전에는 TASK-004의 자체 review gate에 따라 TF-01을 시작하지 않는다.

## 6. 반영본 재검토

- 재검토 대상: `TECHNICAL_FOUNDATION.md` feasibility 반영본, `IMPLEMENTATION_TASK_MAP.md`, `TASK.md`, `HANDOFFS.md`의 `Planner — feasibility finding 해결 추적`
- 재검토 결과: FE-MAJ-01~05와 FE-MIN-01~02가 승인 계약 변경 없이 해소됐다.
- 태스크 상태 확인: `TASK.md`는 `agent_review`이며 Frontend/Backend 구현 전체를 계속 block하고, Reviewer Blocker/Major 0 및 Gmail 사용자 승인 전에는 구현을 시작하지 않는 순서를 유지한다.

| Finding | 재검토 판정 | 확인 근거 |
|---|---|---|
| FE-MAJ-01 | Resolved | 기술 기반 3절이 `packages/contracts/browser|server`, `packages/domain/browser|test` conditional export와 root import 금지, browser bundle audit를 규정한다. success/list/error의 discriminant, RFC3339, cursor, mm/safe integer, schema/geometry version runtime decode 및 malformed/unknown safe UI·관측 경계가 TF-02/05 완료 조건과 handoff에 내려갔다. |
| FE-MAJ-02 | Resolved | 기술 기반 3.1절이 remote query/cache, local document/selection/validation, transient interaction/camera/undo를 분리한다. immutable normalized save snapshot, intent별 Idempotency-Key, 동일 key+snapshot retry, 저장 중 후속 dirty 입력, snapshot 단위 reconcile, 409 입력 보존과 단일 reducer/geometry command path가 TF-05/06 시험 조건에 포함됐다. |
| FE-MAJ-03 | Resolved | 기술 기반 6절과 TF-06/07이 자동 semantic/axe/keyboard/overflow/44px/reduced-motion 검증과 A11Y-01~06 수동 matrix를 분리한다. browser·OS·AT/기기, 320/768/1024/1440, 200/400% zoom, mobile keyboard/sticky action, 발표·초점 기대값, timestamped 증거와 Reviewer handoff가 명시됐다. |
| FE-MAJ-04 | Resolved | 구현 맵 1·4절이 TASK-002가 현재 Frontend 구현 전체를 차단한다고 원복했다. TF-05도 Designer·Planner·Reviewer의 명시 partial-start handoff가 선행이며 nonvisual contract/mock/error/test harness/semantic spike로 제한된다. TF-06은 Figma core-frame handoff와 visual sign-off 없이는 완료가 아니라 `blocked`다. |
| FE-MAJ-05 | Resolved | TF-07은 Frontend 소유 `tests/e2e`와 browser/a11y/visual evidence로, TF-08은 Backend 소유 `tests/performance`, `scripts/verify-*`, production infra/release workflow와 PERF/migration/backup evidence로 분리됐다. 소비 handoff는 허용하되 동일 파일 동시 수정은 금지됐다. |
| FE-MIN-01 | Resolved | TF-01이 Node exact patch를 `engines`·Corepack·version file·CI image digest로 고정하고 pnpm/Turbo 및 주요 도구 exact version, Chrome/Edge/Firefox/Safari 현재·직전 안정 browser matrix와 EOL gate를 완료 조건으로 가진다. |
| FE-MIN-02 | Resolved | TF-01의 static hosting 완료 조건이 SPA fallback에서 `/api/*`, callback, assets를 제외하고, 기술 기반 E2E가 deep-link/returnTo/API no-store smoke를 요구한다. nested public route 직접 진입과 인증 복귀를 production-like 경계에서 검증할 수 있다. |

### 재검토 최종 판정

- 상태: Passed — Reviewer handoff 가능
- Blocker: 0
- Major: 0
- Minor: 0
- 구현 게이트: Frontend feasibility 관점에서 TASK-004는 Reviewer에게 넘길 수 있다. 다만 이는 TASK-002 Figma blocker나 Frontend 구현 착수 권한을 해제하지 않는다. TF-01은 Frontend·Backend 재검토와 TASK-004 Reviewer/사용자 승인 절차를 통과한 뒤에만 시작하고, TF-05/06은 구현 맵에 적힌 별도 Figma/partial-start gate를 그대로 따른다.
