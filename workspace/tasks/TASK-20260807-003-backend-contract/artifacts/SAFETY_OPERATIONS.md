# MVP 공개 안전·운영 계약

- 기준: DEC-004/005/007/008, FR-15, NFR-02/04/06
- 범위: Post/Comment/Proposal의 author withdrawal, report, moderator takedown, audit, rate limit, anonymous HMAC 표식.

## 1. 안전 상태는 콘텐츠와 분리한다

Post와 Feedback header에는 다음 독립 사실을 둔다.

```text
authorWithdrawal = nullable { actorId, reasonCode, reasonNote?, occurredAt, requestId }
moderationTakedown = nullable { actorId, reasonCode, note?, occurredAt, requestId }
```

둘 다 존재할 수 있고 P0에서는 복원하지 않는다. 어떤 사실도 Post/Comment/Proposal 본문, Snapshot, Proposal placement, Feedback reception status를 변경하지 않는다. effective public 계산은 `DOMAIN_MODEL.md`를 따른다.

Post가 회수되면 자식 row를 일괄 UPDATE하지 않는다. public query에서 parent predicate로 즉시 숨기며, parent audit metadata에 당시 영향 자식 개수와 `visibilityPolicyVersion`을 기록한다. 이 방식은 부분 cascade와 자식 작성자의 own withdrawal 사유 오염을 막는다.

## 2. Reason code

### Author withdrawal

`ACCIDENTAL_PUBLICATION | PRIVACY | NO_LONGER_WANTED | OTHER`

### Report

`PERSONAL_INFORMATION | HARASSMENT | SPAM | UNSAFE_CONTENT | COPYRIGHT | OTHER`

### Moderator takedown

`PERSONAL_INFORMATION | HARASSMENT | SPAM | UNSAFE_CONTENT | LEGAL_REQUEST | POLICY_VIOLATION | OTHER`

Author withdrawal의 `OTHER`는 trim 뒤 1~500 code points plain-text `reasonNote`가 필수다. 다른 author reason에는 note를 저장하지 않으며 요청에 non-null note가 오면 422다. Report details는 선택 입력이고, moderator `OTHER` note와 DISMISSED resolution note는 각각 최대 500 code points다. HTML은 거절한다. public response는 author reasonNote, report details, moderator/resolution note를 반환하지 않는다.

## 3. Author withdrawal 절차

1. 인증/CSRF/Idempotency-Key 검증.
2. key replay면 최초 결과 반환.
3. nested parent-child 관계와 작성자 확인.
4. 이미 같은 작성자의 withdrawal이 있으면 새 key도 200 `ALREADY_WITHDRAWN`, 새 audit 없음.
5. reason/note 조합을 정규화·검증한다. `OTHER` note는 필수이고 다른 reason의 note는 null이어야 한다.
6. 없으면 동일 reasonCode/reasonNote의 author withdrawal fact와 `CONTENT_WITHDRAWN_BY_AUTHOR` audit를 같은 트랜잭션으로 기록.
7. Post 대상이면 public cache purge를 요청하고 자식 effective visibility가 즉시 false인지 commit 뒤 확인.

Post owner는 타인이 만든 Comment/Proposal을 withdraw할 수 없다. 신고 또는 자기 Post 전체 withdrawal만 가능하다. author withdrawal 뒤에도 moderator는 별도 takedown을 기록할 수 있다.

## 4. Report 절차

Report는 콘텐츠를 자동으로 숨기지 않는다.

### 4.1 로그인 reporter

- 인증/CSRF/Idempotency-Key 필수.
- principal당 rolling 60분 5건.
- public target만 허용, hidden/없는 대상은 404.
- 같은 key replay는 quota를 다시 쓰지 않는다.

### 4.2 비로그인 reporter

- Idempotency-Key와 유효한 bot challenge token 필수.
- 신뢰 proxy에서 얻은 canonical client IP의 일일 HMAC 표식당 rolling 24시간 3건.
- challenge token은 provider signature, issuer, audience, action=`content_report`, expiry와 **필수** `jti`를 검증한다. `jti`는 16~128 printable ASCII이고 issuer 안에서 고유하며 같은 token 검증에서 안정적이어야 한다.
- anonymous idempotency scope는 `anon-challenge:{SHA256(issuer + NUL + jti)}`이며 token 원문/raw jti를 저장하지 않는다.
- challenge 누락/실패는 403 `CHALLENGE_REQUIRED|CHALLENGE_INVALID`다.

서명·issuer/audience/action과 jti 형식을 먼저 검증해 scope를 얻은 뒤 anonymous idempotency record를 조회한다. 최초 요청 당시 token이 유효했다는 record와 key/hash가 일치하면 token이 이후 만료되거나 single-use 처리됐어도 24시간 보장 창 안에서 최초 결과를 재응답한다. record가 없으면 현재 expiry와 `(issuer,jti)` single-use 조건을 모두 통과해야 하며, 누락/중복 jti 또는 다른 key로 사용된 jti는 403 `CHALLENGE_INVALID|CHALLENGE_ALREADY_USED`로 거절한다. single-use marker와 idempotency record의 보장 창은 모두 최소 24시간이다.

### 4.3 생성과 queue

rate limit 통과 뒤 target effective public을 transaction에서 재확인하고 Report(`OPEN`, revision 0), `REPORT_CREATED` audit, idempotency 결과를 원자 생성한다. 신고 queue는 `(status ASC, createdAt ASC, id ASC)` cursor로 정렬한다.

### 4.4 운영 상태 전이

P0 status는 `OPEN | REVIEWING | ACTIONED | DISMISSED`다.

| 전이 | 권한/효과 |
|---|---|
| `OPEN→REVIEWING` | MODERATOR가 claim, assignee=caller |
| `REVIEWING→OPEN` | 현재 assignee가 release, assignee=null |
| `REVIEWING→ACTIONED` | 현재 assignee, 같은 target의 takedown audit link 필수 |
| `REVIEWING→DISMISSED` | 현재 assignee, 선택 internal resolution note |

ACTIONED/DISMISSED는 terminal이다. 모든 명령은 expected revision과 Idempotency-Key를 요구하고 실제 전이는 header revision +1, append-only status event, `REPORT_STATUS_CHANGED` audit, idempotency 결과를 한 transaction에 기록한다. stale/동시 claim 패자는 409이며 다른 moderator ID를 보지 않는다. exact replay만 최초 결과를 반환한다. takedown에 report ID를 함께 준 경우 takedown fact/audit와 ACTIONED 전이를 한 transaction에서 처리한다.

## 5. Moderator takedown

1. `/ops` 인증과 `MODERATOR` role을 대상 조회 전에 검증한다.
2. Idempotency-Key와 사유를 검증한다.
3. key replay는 최초 결과.
4. author withdrawal 여부와 무관하게 대상을 내부 ID로 찾는다.
5. 같은 moderation fact가 이미 있으면 새 key는 200 `ALREADY_TAKEN_DOWN`, 새 audit 없음. 사유 변경은 P0에서 덮어쓰지 않고 별도 운영 결정이 필요하다.
6. 새 fact, `CONTENT_TAKEN_DOWN` audit, 연결 report status 변경(명시한 report ID가 있을 때)을 한 트랜잭션으로 기록한다.
7. public cache purge 후 Post/child/Comparison 접근이 404인지 검증한다.

role 검증 실패는 대상 존재와 무관하게 401/403이다. 운영 UI는 최소한의 metadata만 먼저 보여 주며 민감 본문 조회는 별도 audited action으로 취급한다.

## 6. AuditEvent 계약

필수 action:

- `CONTENT_WITHDRAWN_BY_AUTHOR`
- `CONTENT_TAKEN_DOWN`
- `REPORT_CREATED`
- `REPORT_STATUS_CHANGED`
- `FEEDBACK_STATUS_CHANGED`
- `DRAFT_PUBLISHED`
- `PUBLIC_CACHE_PURGE_FAILED`
- `RATE_LIMIT_BLOCKED`는 집계 로그로만 남기며 target/user 원문을 넣지 않는다.

필수 필드:

```json
{
  "id": "audit-id",
  "action": "CONTENT_TAKEN_DOWN",
  "actorType": "MODERATOR",
  "actorId": "internal-user-id",
  "targetType": "PROPOSAL",
  "targetId": "proposal-id",
  "reasonCode": "PERSONAL_INFORMATION",
  "reasonNote": null,
  "requestId": "req-id",
  "idempotencyRecordId": "idem-id",
  "occurredAt": "2026-08-07T04:00:00Z",
  "policyVersion": 1,
  "metadata": { "parentPostId": "post-id", "affectedChildCount": 0 }
}
```

Audit는 append-only이며 application role에 UPDATE/DELETE 권한을 주지 않는다. author withdrawal의 정규화된 `reasonNote`만 제한된 audit column에 fact와 같은 값으로 보존하고 AUDITOR/승인된 incident access에만 허용한다. public 응답, 일반 moderator queue, application/access log에는 절대 노출하지 않는다. 그 밖의 body, description, 정확한 주소, email, raw IP, session/CSRF/challenge token은 금지한다. 일반 사용자에게 audit endpoint를 제공하지 않는다. Feedback public UI에는 current status/시간/`POST_AUTHOR`만 보인다.

Audit와 Report details의 보존 기간은 OQ-05 미결정 사항이다. 승인된 기간·법적 근거·지역·삭제/보존 예외·사용자 통지 정책이 `DECISIONS.md`에 생기기 전까지 값은 구현 기본값이 아니며 destructive cleanup은 비활성이다. schema는 nullable `retentionPolicyVersion`과 cleanup index만 준비할 수 있다. rate-limit/HMAC marker와 anonymous challenge single-use marker는 남용 방지 목적의 24시간 기술 창을 넘기지 않는다.

## 7. Rate limit

| Operation | Scope | Limit/window |
|---|---|---:|
| Comment 생성 | authenticated principal | 10 / rolling 60분 |
| Proposal 생성 | authenticated principal | 5 / rolling 60분 |
| Report 생성 | authenticated principal | 5 / rolling 60분 |
| Report 생성 | anonymous daily HMAC marker | 3 / rolling 24시간 |

원자 sliding-window counter 또는 동등하게 과다 허용하지 않는 알고리즘을 사용한다. key는 operation과 scope를 분리한다. `Retry-After`를 초 단위로 반환하고 내부 bucket key/남은 사용자 정보를 노출하지 않는다.

처리 순서상 성공 idempotency replay는 quota를 소비하지 않는다. 새 key 요청은 JSON/header/challenge의 기본 형식 검증을 통과한 뒤 quota를 먼저 소비하므로 이후 도메인 validation이 422여도 사용량에 포함한다. malformed 400, 401, CSRF/challenge 실패는 사용자 quota를 소비하지 않는다.

rate limiter가 불가하면 rate-limit 적용 대상인 Comment/Proposal/Report는 fail closed `503 SAFETY_DEPENDENCY_UNAVAILABLE`; Draft 저장·publish와 공개 GET은 계속 허용한다. publish 남용 제한을 추가하려면 승인된 별도 한도가 필요하다.

## 8. Trusted proxy와 anonymous IP HMAC

### 8.1 신뢰 경계

- 애플리케이션은 명시한 reverse proxy/load balancer CIDR 또는 고정 hop에서만 연결을 받도록 network ACL을 둔다.
- socket peer가 trusted proxy가 아니면 `Forwarded`, `X-Forwarded-For`, `X-Real-IP`를 모두 무시하고 peer IP를 사용한다.
- peer가 trusted이면 배포별로 하나의 전달 header 규칙만 사용한다. proxy는 외부에서 온 같은 header를 제거하고 자신이 계산한 값을 새로 기록해야 한다.
- 여러 hop은 오른쪽부터 설정된 trusted proxy를 제거해 최초 untrusted client address를 선택한다. 무조건 왼쪽 첫 값을 신뢰하지 않는다.
- trusted proxy 목록이 비었거나 모순이면 anonymous report를 503으로 fail closed하고 header를 추측하지 않는다.
- reverse proxy/WAF/access log도 이 개인정보 경계에 포함한다. 서비스 소유 로그에는 raw client IP를 쓰지 않도록 비활성화·가명화하고, 외부 provider가 보안상 보관한다면 접근권한·지역·최소 보존 기간을 공개 베타 전 운영 runbook에 기록한다.

### 8.2 Canonical IP

- IPv4는 4-byte network order, IPv6는 16-byte network order로 parse한다.
- IPv4-mapped IPv6는 IPv4로 정규화한다.
- 문자열, port, zone identifier를 HMAC 입력으로 직접 쓰지 않는다.
- raw IP는 요청 메모리에서 HMAC 계산 뒤 폐기하고 application log/DB/metrics label에 넣지 않는다.

### 8.3 회전 HMAC

UTC 일자별 key를 secret manager의 master에서 HKDF로 파생한다.

```text
K_day = HKDF-SHA256(master, salt="furniture-report-rate-v1", info=UTC-YYYY-MM-DD)
marker = base64url(HMAC-SHA256(K_day, canonicalIpBytes || 0x00 || "anonymous-report"))
```

master와 K_day는 저장소/로그에 넣지 않는다. current/previous day key만 메모리에 두어 경계 재시도를 허용하고 정기 회전한다. UTC 날짜 경계 뒤 24시간 window 동안은 같은 canonical IP에 대해 current/previous marker의 활성 bucket 합계를 검사하되 두 marker를 영구 연결해 저장하지 않는다. marker/bucket TTL은 생성부터 24시간 이하이며 그 이후 날짜 사이를 연결할 수 없다. 키 회전 실패는 anonymous report를 503으로 막고 인증 report에는 영향 주지 않는다.

## 9. Cache와 회수 전파

P0 public content는 `Cache-Control: no-store`를 기본으로 권고한다. CDN/cache를 도입하면 Post/Proposal/Comment/Comparison의 surrogate key를 parent Post에 연결하고 withdraw/takedown commit 뒤 purge한다.

purge 실패 시 DB predicate는 원본 권한 소스여야 하며 stale cache가 콘텐츠를 제공하지 않도록 짧은 TTL/edge authorization을 사용한다. 실패는 high-priority `PUBLIC_CACHE_PURGE_FAILED` audit/alert를 남긴다. Snapshot 독립 cache key/URL을 만들지 않는다.

## 10. 로그와 관측

- 구조화 필드: `requestId`, route template, operation, safe error code, HTTP status, latency, actorType, targetType, policyVersion.
- 금지: body/설명/댓글, raw IP/HMAC master, challenge token, cookie, Authorization, 타 사용자 ID가 포함된 오류 상세.
- HMAC marker 자체도 high-cardinality metric label이나 일반 request log에 넣지 않는다. rate-limit storage에서만 TTL 동안 사용한다.
- 404 existence hiding 대상은 resource state를 로그 message에 쓰지 않고 내부 restricted security event에서만 opaque target hash로 추적한다.

Alert 후보: takedown 실패, public cache purge 실패, audit insert 실패, rate limiter fail-closed 증가, comparison integrity error, unsupported geometry version.

## 11. 장애/경쟁 기대 결과

| 상황 | 결과 |
|---|---|
| withdraw와 Feedback status 경쟁 | 먼저 commit한 조건을 기준으로 status 200 또는 후행 404; partial event 없음 |
| author withdraw와 moderator takedown 경쟁 | 두 독립 fact/audit 모두 보존 가능; public은 항상 404 |
| report 중 target 회수 | transaction 재확인 뒤 404 또는 Report 201; 숨겨진 target 신규 Report 없음 |
| rate limit store 장애 | rate-limit 대상 Comment/Proposal/Report만 503 fail closed; Draft/Feedback status/public GET 영향 없음 |
| audit insert 실패 | withdraw/takedown/report/status command 전체 rollback |
| cache purge 실패 | DB는 hidden 유지, 경보/audit; cache가 권한 소스가 되어서는 안 됨 |
| HMAC key 회전 실패 | anonymous report만 503, raw IP 저장 fallback 금지 |

## 12. 출시 전 운영 게이트

- trusted proxy topology와 spoofing test 승인.
- secret manager/HKDF rotation runbook과 key 접근 권한 승인.
- moderator role 부여·회수와 break-glass 절차 승인.
- Report queue 담당, SLA, 사용자 통지 정책 승인.
- OQ-05: Audit/Report 보존 기간·법적 근거·지역·삭제/보존 예외와 삭제 job 승인. 결정 전 destructive cleanup 금지.
- 429/503 대시보드와 takedown/cache purge alert 수신자 지정.

이 운영 게이트 미완료는 공개 베타의 안전 기능 미완료로 취급한다.
