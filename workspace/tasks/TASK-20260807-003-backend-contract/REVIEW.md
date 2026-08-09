# Reviewer re-review report

- Reviewer: Reviewer
- Reviewed at: 2026-08-07
- Verdict: **Ready for user approval**
- Finding count: Blocker 0 / Major 0 / Minor 2 / Suggestion 1
- Scope: `DOMAIN_MODEL.md`, `API_CONTRACT.md`, `AUTHORIZATION_MATRIX.md`, `SAFETY_OPERATIONS.md`, `TEST_CONTRACT.md`, `BACKEND_CONTRACT_RESOLUTION.md`; DEC-009; TASK-002 UX/accessibility/screen contract와 각 handoff

## Verdict rationale

이전 Major 6건과 Minor 4건은 현재 다섯 계약 및 테스트 수용 기준에 반영됐다. DEC-009은 공개·일반 목록의 createdAt 정렬을 보존하면서 소유자 Draft 목록만 updatedAt 정렬로 예외화했고, Backend와 UX가 같은 owner/filter-bound frozen list snapshot 의미를 사용한다. same-wall keep-clear, withdraw OTHER note, anonymous issuer+jti, Report 운영 lifecycle과 OQ-05 cleanup gate도 Domain/API/Auth/Safety/Test 전반에서 일치한다.

새 Blocker/Major는 발견하지 않았다. 남은 두 Minor는 구현 의미를 뒤집지 않는 문서 정리·wire 명시 문제이므로 계약 태스크는 **Ready for user approval**이다. 이 판정은 Gmail의 사용자 승인이나 `docs/` 승격을 대신하지 않는다.

## Previous Major resolution

| 이전 finding | 판정 | 확인 근거 |
|---|---|---|
| `BE-MAJ-01` Draft 목록 정렬·DTO | **Resolved** | DEC-009, Domain 3.3/12, API 1.2/3, TEST DRAFT-13~17이 `(updatedAt DESC,id DESC)`, owner/filter-bound 15분 list snapshot, frozen membership, ACTIVE/PUBLISHED DTO와 N+1 금지를 일치시킨다. 공개·일반 목록은 createdAt 기준을 유지한다. |
| `BE-MAJ-02` keep-clear 범위 | **Resolved** | Domain 4.2는 같은 wall ID의 양의 면적 중첩만 구조 오류로 보고 다른 벽 중첩은 valid로 둔다. TEST GEO-V1-13~19는 same-wall/cross-wall, 1 mm 교차와 변 접촉, 가구와 합집합 충돌을 분리한다. |
| `BE-MAJ-03` withdraw `OTHER` note | **Resolved** | Domain의 `AuthorWithdrawalFact`, API withdraw body, Safety reason 규칙과 제한 audit, TEST SAFE-21~25가 OTHER 1~500 code points, non-OTHER null/생략, 멱등 hash, public/log redaction을 세 target에 적용한다. |
| `BE-MAJ-04` anonymous challenge `jti` | **Resolved** | Domain 10, API 1.4/6, Safety 4.2, TEST PROXY-14~21이 필수 issuer+jti, hash scope, raw token/jti 비저장, single-use, 동일 key/hash replay 우선과 24시간 경계를 정의한다. |
| `BE-MAJ-05` Report lifecycle | **Resolved** | Domain 9/11/12, API의 queue/detail/status endpoint, Auth 8.1/9, Safety 4.4/5/6, TEST SAFE-26~32/MIG-10이 OPEN claim, assignee release/resolve, terminal 상태, revision, event/audit/idempotency, takedown link와 경쟁/rollback을 다룬다. |
| `BE-MAJ-06` OQ-05 retention | **Resolved as a safe gate** | 고정 365/90일 값은 제거됐다. Domain 13, Safety 6/12, TEST SAFE-19/MIG-11은 정책 승인 전 nullable policy metadata/index만 허용하고 destructive cleanup scheduler/flag를 비활성화한다. |

OQ-05 자체의 정책값은 아직 미결정이다. 이는 이 계약의 결함이 아니라 명시적 운영/법무 게이트이며, 사용자 승인만으로 보존 기간이나 cleanup이 승인된 것으로 해석해서는 안 된다.

## Previous Minor resolution

| 이전 finding | 판정 | 확인 근거 |
|---|---|---|
| `BE-MIN-01` Feedback subtype 정합성 | **Resolved** | Domain 7.3의 단일 service/repository 경로와 deferred DB guard, TEST FDBK-03/15/16, MIG-10이 정확히 한 subtype과 kind 일치를 강제한다. |
| `BE-MIN-02` publish audit 원자성 | **Resolved** | Domain transaction 표와 API publish, TEST DRAFT-08/09가 `DRAFT_PUBLISHED` audit를 동일 transaction 및 fault rollback 범위에 포함한다. |
| `BE-MIN-03` Feedback 409 복구 | **Resolved** | API는 409에 안전한 current FeedbackView/counts를, 성공/NO_CHANGE에 count를 반환하고 hidden 전환은 404로 수렴한다. TEST FDBK-17~18이 이를 검증한다. |
| `BE-MIN-04` test trace/503 문구 | **Resolved** | 추적표는 SAFE-01~32, PROXY-01~21을 가리키며 SAFE-16은 fail-closed 대상을 Comment/Proposal/Report로 제한한다. |

## Blocker

없음.

## Major

없음.

## Minor

### BE-MIN-05 — 현재 태스크/해결 추적의 Draft 정렬 coordination 문구가 이미 완료된 DEC-009 동기화보다 뒤처져 있다

- 근거: `TASK.md`의 Goal/known constraints/next action과 `BACKEND_CONTRACT_RESOLUTION.md` 27~29/51~55는 DEC-002~008만 기준으로 들거나 TASK-002가 아직 createdAt이며 shared DEC가 없다고 설명한다. 실제 shared DEC-009과 최신 TASK-002 UX/화면/handoff는 updatedAt 예외를 이미 동기화했다.
- 재현 절차: 새 계약 구현 담당자가 `TASK.md`의 Known constraints와 해결 추적의 Remaining handoff만 읽고 shared schema 착수 가능 여부를 판단한다.
- 기대 동작: DEC-009을 현재 기준에 포함하고 Planner/Designer 정렬 handoff를 완료로 표시한다. OQ-05와 TASK-002 Figma blocker만 별도 후속으로 남긴다.
- 담당 역할: Backend Developer, Planner

### BE-MIN-06 — 선택적 takedown+Report ACTIONED 원자 경로의 request wire shape가 완전히 명시되지 않았다

- 근거: API 6절의 takedown body 예시는 `reasonCode`와 `note`만 정의하지만 뒤 문단은 `reportId`와 `expectedReportRevision`을 함께 받으면 takedown과 ACTIONED를 원자 처리한다고 규정한다. Domain/Safety/Test에는 의미가 있으나 실제 필드 위치, nullable/필수 조합과 오류 code가 하나의 request schema로 고정되지 않았다.
- 재현 절차: Moderator client가 REVIEWING report를 takedown과 함께 ACTIONED로 닫기 위해 `POST /ops/content/{type}/{id}/takedown` 요청 body를 구현한다.
- 기대 동작: optional `reportId`/`expectedReportRevision`의 정확한 body schema, 함께/단독 사용 규칙, target/revision 불일치 오류를 API에 명시하고 SAFE-30/32 request snapshot과 연결한다.
- 담당 역할: Backend Developer; 운영 UI 소비 확인은 Frontend Developer

## Suggestion

### BE-SUG-01 — OpenAPI/JSON Schema와 DB invariant 목록으로 계약을 기계 검증한다

후속 단일 소유자 계약 조정 태스크에서 endpoint DTO/error enum을 schema로 만들고 예제·UX field path·테스트 snapshot을 같은 schema로 검증하면 prose와 구현의 drift를 줄일 수 있다.

## Focus verification

- **Draft ordering:** 공개·일반 목록과 Post는 createdAt, 소유자 ACTIVE/PUBLISHED Draft 목록만 updatedAt이다. `updatedAt`은 ACTIVE 저장 성공과 publish 때만 바뀌며 cursor chain은 최초 membership/순서를 동결한다.
- **Deletion contract:** API PUT의 complete-replacement semantics가 TASK-002의 배열 ID 제거/로컬 undo/409 보존 UX와 충돌하지 않는다.
- **Withdraw OTHER:** request → fact → restricted audit → test에 note가 보존되고 public/application log에는 노출되지 않는다.
- **Report lifecycle:** queue/detail/status, role-first authorization, assignee, revision, terminal 상태, event/audit/idempotency와 takedown link가 정의됐다.
- **Keep-clear:** same-wall 구조 중첩만 invalid이며 cross-wall 중첩은 가구 금지 영역 합집합으로만 작동한다.
- **Anonymous jti:** issuer+jti가 필수 scope이고 raw 값은 저장하지 않으며 replay/single-use 경계가 시험된다.
- **OQ-05:** 보존 기간 미결정 상태를 유지하고 승인 전 기간 기반 삭제를 기술적으로 비활성화한다.

## Verification performed

- 최신 다섯 계약, 해결 추적, TASK/HANDOFFS, DEC-009과 TASK-002 UX/접근성/화면 소비 계약을 교차 검토했다.
- 이전 Major/Minor의 금지 문구와 새 테스트 ID를 정적 검색하고 정렬·DTO·geometry·withdraw·jti·Report·retention의 request→model→authorization→operation→test 추적을 확인했다.
- 저장소에 Git 메타데이터가 없어 VCS diff는 열람할 수 없었고, 현재 본문·해결 추적·handoff의 변경 위치를 직접 비교했다. 제품 코드/DB가 없는 문서 태스크라 실행 테스트는 수행하지 않았다.
- Gmail 발송, 사용자 승인 판정, Figma 쓰기, `docs/` 승격, TASK/INDEX/공유 STATUS 변경은 수행하지 않았다.

## Implementation readiness

- Core data/API/safety contract: **Ready for user approval**
- Shared contract/domain implementation: **Reviewer gate passed; user approval 후 단일 소유자 태스크에서 진행**
- OQ-05 destructive cleanup: **Not authorized; 별도 정책 결정 전 계속 disabled**
- User Gmail approval: **별도 최종 게이트**
