# Backend contract review resolution

- Task: `TASK-20260807-003-backend-contract`
- Owner: Backend Developer
- Date: 2026-08-07
- Source findings: 이 태스크 `REVIEW.md` Major 6/Minor 4와 TASK-002 교차 Major/Minor
- Status: `agent_review` (Reviewer 재검토 요청)

`REVIEW.md`는 증빙 원본이므로 수정하지 않았다. 이 문서는 각 finding과 실제 계약/시험 변경을 추적한다.

## Resolution matrix

| Finding | 처리 | 동기화 위치 | 재검토 초점 |
|---|---|---|---|
| BE-MAJ-01 Draft 목록 | 사용자 remediation 지시의 `(updatedAt DESC,id DESC)`로 고정; `asOf` cursor와 `ACTIVE_DRAFT`/`PUBLISHED_DRAFT` wire DTO 확정 | DOMAIN 3.3/12, API 1.2/3, TEST DRAFT-13~17 | DTO 필수 필드, document 미포함, N+1 없음, cursor 안정성 |
| BE-MAJ-02 keep-clear | 같은 wall ID의 구조 간 양의 면적 중첩만 금지; 다른 벽 코너 중첩은 valid이고 가구 금지 영역 합집합에는 포함 | DOMAIN 4.2/4.3, TEST GEO-V1-13~19 | same-wall 1 mm/변 접촉, cross-wall corner fixture |
| BE-MAJ-03 withdraw OTHER | request/fact/restricted audit에 정규화 note 보존; OTHER만 1~500 필수, public/log redaction | DOMAIN 9, API 6, AUTH 8.1, SAFETY 1~3/6, TEST SAFE-21~25 | 세 target, validation, replay/hash, redaction |
| BE-MAJ-04 anonymous jti | issuer 안에서 안정·고유한 필수 jti와 issuer+jti scope, single-use/멱등 24시간 경계 확정 | DOMAIN 10, API 6, SAFETY 4.2, TEST PROXY-14~21 | 누락/중복/다른 key/만료 replay/quota |
| BE-MAJ-05 Report lifecycle | OPEN/REVIEWING/ACTIONED/DISMISSED 전이, claim/assignee, revision, endpoint, 권한, event/audit/멱등 및 takedown link 확정 | DOMAIN 9/11/12, API 6, AUTH 8.1/9, SAFETY 4.4/5/6, TEST SAFE-26~32/MIG-10 | 동시 claim, 비assignee, terminal, ACTIONED FK, rollback |
| BE-MAJ-06 OQ-05 retention | Audit/Report 기간 숫자를 삭제하고 Planner 결정 요청으로 복원; 결정 전 destructive cleanup 비활성 | DOMAIN 13, SAFETY 6/10, TEST SAFE-19/MIG-11, TASK/HANDOFF | 공유 결정 전 삭제가 실제로 불가능한지 |
| BE-MIN-01 Feedback subtype | service 단일 진입점 + deferred DB guard로 kind와 정확히 한 subtype을 양방향 강제 | DOMAIN 7.2~7.3, TEST FDBK-03/15/16, MIG-10 | kind 불일치와 두 subtype 동시 insert |
| BE-MIN-02 publish audit | `DRAFT_PUBLISHED`를 publish transaction 필수 row로 포함, audit 실패 전체 rollback | DOMAIN 11, API 3, TEST DRAFT-08/09 및 TX fault | Snapshot/Post/Draft/idempotency partial 없음 |
| BE-MIN-03 Feedback 409 | 409에 안전한 current FeedbackView/counts, 성공/NO_CHANGE에 counts 제공; hidden은 404 | API 5, TEST FDBK-17/18 | UX가 즉시 최신 상태/집계를 반영 가능 |
| BE-MIN-04 trace/503 | 실제 test range로 갱신하고 fail-closed 대상을 Comment/Proposal/Report로 한정 | TEST 2/10, SAFETY 경쟁 표 | range 누락과 Feedback status 오판 없음 |
| BE-SUG-02 visibility 용어 | 추상 `VisibilityAction`을 실제 두 safety fact로 교체 | DOMAIN 2 | migration entity 혼선 없음 |

## Draft ordering coordination note

현재 TASK-002 저장소 명세와 승인 문서는 `(createdAt DESC,id DESC)`를 적고 있으나, 이번 명시적 remediation 지시는 Draft 목록을 `(updatedAt DESC,id DESC)`로 요구했다. Backend 계약은 최신 사용자 지시를 적용했다. 이는 공유 `DECISIONS.md`를 수정하지 않은 태스크 범위 결정이며, Reviewer 재검토와 동시에 Planner/Designer가 승인 문서·UX 소비 문구를 updatedAt 기준으로 동기화해야 교차 계약이 완전히 닫힌다. 그 전까지 Frontend 공유 schema 승격은 금지한다.

선택한 pagination 의미는 첫 page에서 owner/filter별 ID와 sort tuple membership을 15분간 고정하는 서버 측 목록 snapshot이다. page 사이에 row가 저장돼도 현재 pagination의 membership/순서는 유지되고, 새로고침한 첫 page에는 최신 updatedAt 순서가 반영된다. 카드의 마지막 저장 시각과 재진입 우선순위가 일치한다.

## OQ-05 Planner decision request

이 태스크는 과거 초안의 고정 Audit/Report 기간을 제안하거나 기본값으로 간주하지 않는다. Planner는 운영/법무 소유자와 다음을 결정해 공유 DEC로 기록해야 한다.

- 처리 목적과 법적 근거, 적용 지역
- Audit와 Report 각 보존 기간 및 legal hold/보안 incident 예외
- details/reasonNote의 분리 보존·접근 범위
- 삭제/익명화 방법, 사용자 통지, 정책 version과 rollout/rollback

결정 전 구현 허용 범위는 nullable policy version과 index뿐이다. 기간 기반 delete/anonymize job은 feature flag 기본 off이고 migration/rollback으로 켜지지 않는다.

## Validation performed

- 문서 정적 점검: Major/Minor 핵심 용어, test ID range, 금지된 365/90 기술 기본값, 선택적 jti, cross-wall invalid fixture 잔존 여부를 `rg`로 대조한다.
- 계약 교차 점검: DOMAIN/API/AUTHORIZATION/SAFETY/TEST의 Report 전이·revision·권한·audit, withdrawal note, idempotency scope가 동일한지 확인한다.
- 제품 코드/DB가 없는 문서 태스크이므로 실행 테스트는 없으며 `TEST_CONTRACT.md`에 후속 자동화 수용 기준을 추가했다.
- `REVIEW.md`, shared `DECISIONS.md`, Gmail, Figma, `docs/`, `packages/contracts`, `packages/domain`은 변경하지 않았다.

## Remaining handoff

1. Reviewer: Major 6/Minor 4 해결과 cross-document 일관성 재검토.
2. Planner/Designer: Draft updatedAt 정렬을 승인 문서/TASK-002 UX에 동기화하거나 명시적으로 변경 요청.
3. Planner/운영·법무: OQ-05 결정. 결정 전 cleanup 구현 금지.
4. Frontend: Reviewer와 정렬 기준 동기화가 끝난 뒤에만 shared schema 구현.
