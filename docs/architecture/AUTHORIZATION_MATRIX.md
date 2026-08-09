# MVP 인증·권한 계약

- 기준: DEC-005, DEC-007~008, FR-01/07~10/15/20, NFR-02
- 원칙: 인증(authentication), 객체 가시성, 행위 권한을 순서대로 검사하고 숨겨야 하는 객체는 404로 수렴한다.

## 1. Principal

```text
AnonymousPrincipal
AuthenticatedPrincipal { userId, sessionId, roles[] }
```

P0 role은 일반 사용자 `USER`, 운영 집행 `MODERATOR`, 감사 읽기 `AUDITOR`다. role 부여/회수는 public API 밖의 승인된 운영 절차로만 하며 자기 승격 endpoint를 두지 않는다. 모든 소유권 비교는 세션 `userId`를 사용한다.

## 2. 인증/세션 경계

- 공개 읽기는 세션 없이 가능하다.
- 보호 쓰기의 세션 없음/만료는 401 `AUTHENTICATION_REQUIRED`다.
- cookie session이면 `Secure`, `HttpOnly`, `SameSite=Lax` 이상을 사용하고 unsafe method는 CSRF token을 검증한다. token 누락/불일치는 403 `CSRF_VALIDATION_FAILED`다.
- 로그인 복귀 URL은 same-origin allowlist만 허용하고 임의 외부 URL redirect를 금지한다.
- 요청 body의 `ownerId`, `authorId`, `statusChangedBy`, `moderatorId`는 허용하지 않거나 무시하지 않고 400으로 거절한다.
- 세션/CSRF/Authorization header, challenge token은 로그에 남기지 않는다.

## 3. 상태 predicate

```text
postOwnPublic = post.authorWithdrawnAt == null
             && post.moderationTakenDownAt == null

feedbackOwnPublic = feedback.authorWithdrawnAt == null
                  && feedback.moderationTakenDownAt == null

feedbackEffectivePublic = postOwnPublic && feedbackOwnPublic
```

부모 Post 회수는 자식 own 상태를 수정하지 않는다. 모든 public child query는 parent predicate를 반드시 포함한다.

## 4. 오류 선택 규칙

1. public 여부와 무관한 보호 명령에 인증이 없으면 401.
2. 객체 존재를 숨겨야 하는 Draft, 숨겨진 Post/Feedback, 잘못된 parent-child 조합은 404.
3. effective public 객체가 존재함이 이미 공개되어 있고 인증 actor의 정책상 행위만 금지되면 403.
4. `/ops/*`는 객체 조회 전에 role을 검사한다. 비로그인 401, role 없는 인증 사용자 403이며 대상 존재를 확인하지 않는다.
5. malformed request는 객체 조회 전에 400일 수 있으나, body validation이 숨겨진 객체의 상태를 드러내면 안 된다.

## 5. Draft matrix

| 행위 | Anonymous | 다른 USER | Owner | MODERATOR |
|---|---:|---:|---:|---:|
| `POST /drafts` | 401 | 201(자기 Draft) | 201 | role만으로 타인 생성 불가 |
| `GET /drafts` | 401 | 자기 목록만 200 | 자기 목록만 200 | role만으로 타인 목록 불가 |
| `GET /drafts/{id}` ACTIVE | 404 | 404 | 200 | 404 |
| `GET /drafts/{id}` PUBLISHED | 404 | 404 | 200 read-only link | 404 |
| `PUT` ACTIVE 최신 revision | 401 | 404 | 200 | 404 |
| `PUT` PUBLISHED | 401 | 404 | 404 | 404 |
| publish ACTIVE | 401 | 404 | 201 | 404 |
| publish PUBLISHED 새 key | 401 | 404 | 200 ALREADY_PUBLISHED | 404 |

Moderator는 일반 사용자 Draft에 접근하지 않는다. 별도 법적/보안 조사 접근이 필요하면 새 결정과 audited internal tool이 필요하다.

## 6. Public content 읽기 matrix

| 대상 상태 | Anonymous | 인증 USER/작성자 | MODERATOR public API |
|---|---:|---:|---:|
| Post own public | 200 | 200 | 200 |
| Post withdrawn/taken down | 404 | 404 | 404 |
| Comment/Proposal own+parent public | 200 | 200 | 200 |
| child own hidden 또는 parent hidden | 404 | 404 | 404 |
| Comparison 양쪽 public | 200 | 200 | 200 |
| Snapshot 독립 route | 404(no route) | 404(no route) | 404(no route) |

운영자는 `/ops` service에서만 회수 객체 metadata를 다룬다. public serializer 우회 권한은 없다.

## 7. Comment/Proposal/Feedback matrix

| 행위/조건 | Anonymous | 일반 인증 USER | Feedback author | Post owner |
|---|---:|---:|---:|---:|
| public Post에 Comment 생성 | 401 | 201 | 201 | 201 |
| public Post에 Proposal 생성 | 401 | 201 | 201 | 201 |
| hidden Post에 생성 | 401 | 404 | 404 | 404 |
| public Feedback status 읽기 | 200 | 200 | 200 | 200 |
| public Feedback status 변경 | 401 | 403 | 403, 단 Post owner와 동일인이면 성공 | 200/409 |
| hidden Feedback status 변경 | 401 | 404 | 404 | 404 |
| 다른 Post ID와 Feedback ID 조합 | 401 | 404 | 404 | 404 |

Post owner가 자기 Post에 Comment/Proposal을 작성한 경우 동일 principal이 Feedback author와 Post owner를 모두 가지므로 상태 변경도 허용한다. kind나 author ID는 요청으로 변경할 수 없다.

## 8. Withdrawal/report/takedown matrix

| 행위 | Anonymous | 인증 비작성자 | 콘텐츠 작성자 | Post owner(타인 child) | MODERATOR |
|---|---:|---:|---:|---:|---:|
| public Post withdraw | 401 | 403 | 200 | 해당 Post 작성자면 200 | author가 아니면 public endpoint 403 |
| public Comment/Proposal withdraw | 401 | 403 | 200 | 403 | author가 아니면 public endpoint 403 |
| 이미 author-withdrawn 대상 withdraw 재요청 | 401 | 404 | 같은 key는 최초 결과, 새 key는 200 ALREADY_WITHDRAWN | 타인 child는 404 | public endpoint 404 |
| public 대상 report | challenge 성공 시 201 | 201 | 201 | 201 | 201 |
| hidden/없는 대상 report | challenge 후 404 | 404 | 404 | 404 | public endpoint 404 |
| `/ops/.../takedown` | 401 | 403 | role 없으면 403 | role 없으면 403 | 200 |
| `/ops/reports`/audit 읽기 | 401 | 403 | 403 | 403 | role에 따라 200 |

새 Idempotency-Key로 같은 author withdrawal을 요청하는 경우 API가 대상을 author scope로 안전하게 확인할 수 있으면 200 `ALREADY_WITHDRAWN`을 반환한다. 일반 public GET/다른 actor는 계속 404다. 같은 key replay는 최초 결과다.

운영 takedown은 이미 author-withdrawn인 대상에도 허용하며 별도 moderation fact/audit를 남긴다. 운영자는 콘텐츠 내용을 최소한으로 조회하고 audit read 권한과 takedown 권한을 필요에 따라 분리한다.

### 8.1 Report 운영 역할과 소유권

| 행위 | USER | MODERATOR | AUDITOR only |
|---|---:|---:|---:|
| queue/detail 읽기 | 403 | 200 | 200 read-only |
| OPEN report claim | 403 | 200/409 revision race | 403 |
| REVIEWING release/resolve | 403 | assignee면 200, 다른 moderator면 403 `REPORT_ASSIGNED_TO_OTHER` | 403 |
| ACTIONED/DISMISSED 변경 | 403 | 409 terminal | 403 |
| 제한 audit reasonNote 읽기 | 403 | 별도 AUDITOR/incident 권한 없으면 403 | 200 |

`/ops/*`는 role을 report/target 조회보다 먼저 검사한다. status 변경은 `MODERATOR`, expected revision, Idempotency-Key가 모두 필요하다. assignee 비교는 세션 caller ID로 수행하며 응답은 다른 moderator의 ID를 숨기고 `assignedToCaller` boolean만 제공한다. ACTIONED는 report target과 일치하는 takedown audit 연결까지 검증한다.

## 9. Endpoint별 predicate

| Endpoint 군 | 필수 predicate |
|---|---|
| Draft GET/PUT/publish | `principal.userId == draft.ownerId`; PUT/publish는 ACTIVE |
| Post GET | `postOwnPublic` |
| Comment/Proposal list/GET | `postOwnPublic && feedbackOwnPublic && parent-child FK match` |
| Comment/Proposal POST | 인증 + `postOwnPublic`을 insert transaction 안에서 재확인 |
| Comparison | `postOwnPublic && proposalFeedbackOwnPublic && baseSnapshot match` |
| Feedback status PUT | 인증 + effective public + `principal.userId == post.ownerId` + revision |
| withdraw | 인증 + effective public 또는 author retry scope + `principal.userId == content.authorId` |
| report | 인증 또는 valid challenge + target effective public |
| ops takedown | role 먼저 + target 내부 존재; public 여부 무관 |
| ops report GET | `MODERATOR || AUDITOR`; role 먼저, 최소 metadata projection |
| ops report status PUT | `MODERATOR` role 먼저 + expected revision + OPEN claim 또는 current assignee + 합법 전이 |

## 10. 데이터 접근 계층 규칙

- public repository 함수는 parent ID와 effective visibility predicate 없이는 Snapshot/child를 반환하지 않는다.
- `findById` 같은 무조건 조회 함수는 application public service에 노출하지 않고 internal/ops namespace에 둔다.
- ORM eager relation으로 hidden child가 serializer에 우발 포함되지 않도록 public projection DTO를 별도로 만든다.
- authorization은 controller UI 표시가 아니라 service/transaction boundary에서 다시 수행한다.
- cache key에 principal별 Draft와 public Post를 혼합하지 않는다. Draft/401/403/404 응답은 shared cache 금지. withdrawn/taken_down 전환 시 public cache purge 또는 P0 `Cache-Control: no-store`를 사용한다.

## 11. 필수 보안 테스트

- IDOR: 다른 user ID/body 조작, 순차/임의 UUID, parent ID 교체.
- existence oracle: 없음/타인 Draft/withdrawn/taken_down의 status·body·timing 범주 일치.
- CSRF: token 없음/오류/다른 session token.
- role: USER가 `/ops` 대상 ID 존재 여부를 알 수 없음.
- report ownership: 동시 claim 하나만 성공, assignee가 아닌 moderator의 release/resolve 403, stale revision 409, terminal 전이 거절.
- cache: public→withdraw/takedown 직후 익명 GET 404, 자식/Comparison/Snapshot도 404.
- mass assignment: owner/author/moderator/status audit 필드 주입 거절.
- race: create/status 변경과 parent 회수 경쟁에서 숨겨진 새 public 결과가 남지 않음.
