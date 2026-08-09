# MVP Backend API 계약

- Base path: `/api/v1`
- Media type: `application/json; charset=utf-8`
- 상태: 협업 검토용. 공유 `packages/contracts` 반영 전 문서 계약이다.

## 1. 공통 HTTP 계약

### 1.1 인증과 요청 헤더

- 공개 GET은 세션 없이 허용한다.
- 보호 endpoint는 서버 인증 middleware가 `principal.userId`와 선택적 `roles`를 제공해야 한다.
- 쿠키 세션 구현 시 cookie는 `Secure`, `HttpOnly`, `SameSite=Lax` 이상이며 POST/PUT/PATCH/DELETE는 세션에 결합된 `X-CSRF-Token`을 요구한다.
- 멱등 명령은 `Idempotency-Key`를 요구한다. 8~128자 printable ASCII가 아니면 400이다.
- 서버는 `X-Request-Id`를 생성해 응답과 로그에 넣는다. 클라이언트 값을 받더라도 검증 후 correlation hint로만 사용하고 내부 ID를 대체하지 않는다.
- wire enum은 `ACTIVE`, `OPEN`, `RECTANGLE`처럼 대문자 snake case를 사용한다. 제품 문서의 소문자 상태와 의미는 동일하다.

### 1.2 공통 응답

```json
{
  "data": {},
  "meta": { "requestId": "req_opaque" }
}
```

목록:

```json
{
  "data": [],
  "page": { "nextCursor": null, "limit": 20 },
  "meta": { "requestId": "req_opaque" }
}
```

cursor는 서버 서명/인코딩한 불투명 값이다. 기본·최대 `limit=20`; 잘못된 cursor는 400이다. 댓글은 `(createdAt ASC,id ASC)`, 공개 목록은 기본 `(createdAt DESC,id DESC)`, 내 Draft 목록은 `(updatedAt DESC,id DESC)`다.

### 1.3 오류 envelope

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "입력값을 확인해 주세요.",
    "fieldErrors": [
      { "path": "document.geometry.widthMm", "code": "OUT_OF_RANGE", "message": "1000~20000 mm여야 합니다." }
    ],
    "conflicts": [
      { "code": "FURNITURE_OVERLAP", "sourceId": "f1", "targetId": "f2" }
    ],
    "details": {},
    "requestId": "req_opaque"
  }
}
```

| HTTP | 사용 |
|---:|---|
| 400 | malformed JSON/header/cursor, 알려진 schema와 맞지 않는 타입 |
| 401 | 비로그인 보호 쓰기 `AUTHENTICATION_REQUIRED` |
| 403 | 공개 객체의 정책상 금지, CSRF/challenge 실패, ops role 부족 |
| 404 | 없음, 숨김, 타인 Draft, 부모/자식 effective public 아님 |
| 409 | revision, feedback revision, idempotency key 재사용, 저장 경쟁 |
| 413 | body 상한 초과 |
| 422 | 범위·기하·배치·완전 집합 등 도메인 검증 실패 |
| 429 | rate limit, `Retry-After` 포함 |
| 503 | 안전 dependency/DB 일시 실패; 민감 원인 미노출 |

401/403/404 오류에는 타 사용자 ID, 숨겨진 상태, 내부 FK가 없어야 한다.

### 1.4 멱등 처리 순서

1. 인증/CSRF 또는 anonymous challenge 검증.
2. operation과 scope로 기존 key 조회.
3. 같은 hash면 최초 command 결과 반환; quota/audit/event 추가 없음.
4. 다른 hash면 409.
5. 새 key면 rate limit 후 도메인/권한 조건과 트랜잭션 수행.

성공 replay는 최초 HTTP status를 반환한다. PUBLISHED Draft를 **새 key**로 다시 publish하는 특수 규칙만 200 `ALREADY_PUBLISHED`다.

anonymous report는 예외적으로 challenge의 서명/issuer/audience/action/jti 형식까지만 먼저 검증해 `scopeId`를 만든 뒤 기존 idempotency record를 조회한다. 같은 key/hash의 최초 성공 record가 있으면 이후 expiry/single-use 상태보다 replay가 우선한다. record가 없을 때만 현재 expiry와 single-use marker를 검증한다. raw challenge token은 request hash/idempotency 저장값에서 제외하고, 검증된 issuer+jti scope와 나머지 정규화 body를 hash한다.

## 2. JSON 타입

### 2.1 DraftDocumentV1

```json
{
  "snapshotSchemaVersion": 1,
  "geometry": { "version": 1, "kind": "RECTANGLE", "widthMm": 4000, "depthMm": 3000 },
  "structures": [
    {
      "draftStructureId": "uuid",
      "kind": "DOOR",
      "wallRef": { "kind": "RECTANGLE_SIDE", "side": "TOP" },
      "offsetMm": 600,
      "widthMm": 900
    }
  ],
  "furniture": [
    {
      "draftFurnitureId": "uuid",
      "name": "책상",
      "note": null,
      "widthMm": 1200,
      "depthMm": 600,
      "placement": { "xMm": 1000, "yMm": 1200, "rotation": 0 }
    }
  ],
  "publication": { "title": "작업실 배치", "description": "동선을 봐 주세요." }
}
```

`geometry`와 publication 필드는 incomplete Draft에서 null/빈 값일 수 있다. 배열 ID는 document 안에서 유일해야 한다.

### 2.2 ValidationSummary

```json
{
  "publishable": false,
  "issues": [
    { "path": "document.furniture", "code": "FURNITURE_REQUIRED", "severity": "ERROR" }
  ],
  "conflicts": []
}
```

Draft 저장의 `publishable=false`는 HTTP 성공이다. publish/Proposal에서는 같은 문제를 422로 반환한다.

### 2.3 PublicSnapshotV1

```json
{
  "id": "snapshot-id",
  "snapshotSchemaVersion": 1,
  "geometry": { "version": 1, "kind": "RECTANGLE", "widthMm": 4000, "depthMm": 3000 },
  "geometryHash": "sha256-hex",
  "walls": [
    { "snapshotWallId": "wall-id", "side": "TOP", "lengthMm": 4000 }
  ],
  "structures": [
    { "snapshotStructureId": "s-id", "kind": "DOOR", "snapshotWallId": "wall-id", "offsetMm": 600, "widthMm": 900, "keepClearDepthMm": 800 }
  ],
  "furniture": [
    { "snapshotFurnitureId": "f-id", "name": "책상", "note": null, "widthMm": 1200, "depthMm": 600, "placement": { "xMm": 1000, "yMm": 1200, "rotation": 0 } }
  ]
}
```

Snapshot은 독립 URL로 제공하지 않고 현재 effective public인 Post/Proposal/Comparison 응답 안에서만 노출한다.

### 2.4 FeedbackView

```json
{
  "id": "feedback-id",
  "kind": "COMMENT",
  "receptionStatus": "OPEN",
  "statusRevision": 0,
  "statusChangedAt": "2026-08-07T04:00:00Z",
  "statusChangedByRole": null,
  "createdAt": "2026-08-07T04:00:00Z"
}
```

실제 상태 변경 뒤 `statusChangedByRole`은 `POST_AUTHOR`다. 공개 응답에 변경자 user ID와 전체 audit 이력은 포함하지 않는다.

## 3. Draft API

### `POST /drafts`

- Auth, CSRF, Idempotency-Key 필수.
- body: `{ "document": DraftDocumentV1 | null }`.
- 빈 body document는 서버 기본 빈 Draft로 정규화한다.
- 201:

```json
{
  "data": {
    "id": "draft-id",
    "state": "ACTIVE",
    "revision": 0,
    "document": { "snapshotSchemaVersion": 1, "geometry": null, "structures": [], "furniture": [], "publication": { "title": "", "description": "" } },
    "validation": {
      "publishable": false,
      "issues": [
        { "path": "document.geometry", "code": "GEOMETRY_REQUIRED", "severity": "ERROR" },
        { "path": "document.furniture", "code": "FURNITURE_REQUIRED", "severity": "ERROR" }
      ],
      "conflicts": []
    },
    "createdAt": "2026-08-07T04:00:00Z",
    "updatedAt": "2026-08-07T04:00:00Z"
  },
  "meta": { "requestId": "req" }
}
```

### `GET /drafts?state=ACTIVE|PUBLISHED&cursor=...&limit=20`

소유자의 Draft만 반환한다. 정렬은 `(updatedAt DESC,id DESC)`이며 첫 응답이 owner/filter에 묶인 server-side list membership snapshot을 만든다. cursor는 `listSnapshotId`, frozen 마지막 tuple과 15분 expiry를 서명해 숨긴다. 후속 page는 같은 membership을 사용하므로 중간 저장에도 최초 목록의 ID가 중복·누락되지 않는다. 만료 cursor는 400이고 refresh는 새 snapshot이다. document와 Snapshot은 목록에 포함하지 않는다. item은 다음 두 wire schema 중 정확히 하나다.

```json
{
  "kind": "ACTIVE_DRAFT",
  "draftId": "draft-id",
  "state": "ACTIVE",
  "revision": 3,
  "createdAt": "2026-08-07T04:00:00Z",
  "updatedAt": "2026-08-07T04:10:00Z",
  "room": { "kind": "RECTANGLE", "widthMm": 4000, "depthMm": 3000 },
  "furnitureCount": 5,
  "structureCount": 2,
  "publishable": false,
  "issueCount": 1,
  "links": { "edit": "/drafts/draft-id" }
}
```

불완전 Draft의 `room`은 `null`이다.

```json
{
  "kind": "PUBLISHED_DRAFT",
  "draftId": "draft-id",
  "state": "PUBLISHED",
  "createdAt": "2026-08-07T04:00:00Z",
  "updatedAt": "2026-08-07T04:20:00Z",
  "publishedAt": "2026-08-07T04:20:00Z",
  "publishedPost": {
    "postId": "post-id",
    "title": "작업실 배치",
    "publishedAt": "2026-08-07T04:20:00Z",
    "url": "/posts/post-id"
  }
}
```

서버는 Draft/Post join과 집계 projection 한 번으로 page를 구성해 item별 document decode 또는 N+1 조회를 하지 않는다. `updatedAt`은 ACTIVE 저장 성공과 publish 전이 때만 갱신한다.

### `GET /drafts/{draftId}`

- owner만 200.
- 비로그인도 GET 자체는 404이고 타인/없는 Draft도 404다.
- PUBLISHED는 `state`, `revision`, `publishedPostId`, `publishedAt`만 포함한 읽기 전용 결과다.

### `PUT /drafts/{draftId}`

- Auth, CSRF, Idempotency-Key 필수.
- body: `{ "expectedRevision": 3, "document": DraftDocumentV1 }`.
- ACTIVE owner만 허용. complete replacement semantics다.
- 성공 200, revision +1, document와 ValidationSummary 반환.
- stale: `409 REVISION_CONFLICT`, `details.currentRevision`만 안전하게 포함.
- PUBLISHED/타인/없음: 404.

### `POST /drafts/{draftId}/publish`

- Auth, CSRF, Idempotency-Key 필수.
- body:

```json
{
  "expectedRevision": 4,
  "publicDisclosureAcknowledged": true
}
```

- false/누락은 422 `PUBLIC_DISCLOSURE_REQUIRED`.
- 성공 시 현재 공개 고지 policy version과 서버 확인 시각을 Post에 보존한다. 클라이언트가 policy version/시각을 지정하지 않는다.
- ACTIVE owner의 최신·publishable Draft만 처리한다.
- 201 `PUBLISHED`:

```json
{
  "data": { "result": "PUBLISHED", "draftId": "draft-id", "postId": "post-id", "snapshotId": "snapshot-id" },
  "meta": { "requestId": "req" }
}
```

- 같은 key replay는 최초 201.
- 이미 PUBLISHED인 owner Draft에 새 key/어떤 expectedRevision이 오면 state 확인이 revision보다 우선하며 200 `{ "result":"ALREADY_PUBLISHED", "postId":"existing" }`다.
- publish 트랜잭션은 `DRAFT_PUBLISHED` audit까지 `DOMAIN_MODEL.md`의 원자 범위에 포함한다. audit insert 실패는 Snapshot/Post/Draft/idempotency와 함께 rollback한다.

## 4. Public Post API

### `GET /posts/{postId}`

effective public Post만 200이며 비로그인 허용. 응답은 Post 내용, owner 공개 프로필, `PublicSnapshotV1`, Feedback 상태별 count, 댓글/Proposal 하위 URL을 포함한다. Post 또는 own safety fact가 있으면 모든 사용자에게 404다.

```json
{
  "data": {
    "id": "post-id",
    "title": "작업실 배치",
    "description": "동선을 봐 주세요.",
    "author": { "id": "public-user-id", "displayName": "사용자" },
    "snapshot": {},
    "feedbackCounts": { "OPEN": 2, "ACKNOWLEDGED": 1, "PLANNED": 0, "DECLINED": 0 },
    "createdAt": "2026-08-07T04:00:00Z"
  },
  "meta": { "requestId": "req" }
}
```

counts는 effective public Feedback만 센다.

### `GET /posts/{postId}/comments?receptionStatus=OPEN&cursor=...`

부모와 Comment Feedback 모두 effective public인 항목만 반환한다. 정렬 `(createdAt ASC,id ASC)`. 각 항목은 comment body, public author, FeedbackView를 포함한다.

### `POST /posts/{postId}/comments`

- Auth, CSRF, Idempotency-Key 필수.
- 인증 principal당 rolling 60분 10건.
- body: `{ "body":"...", "publicDisclosureAcknowledged":true }`.
- 성공 시 현재 공개 고지 policy version/서버 확인 시각을 Feedback header에 보존한다.
- parent effective public을 transaction 안에서 확인.
- 201: `{ "data": { "commentId":"...", "feedback": FeedbackView } }`.
- parent hidden/없음 404; 길이/고지 422; rate 429.

### `GET /posts/{postId}/proposals?receptionStatus=PLANNED&cursor=...`

부모와 Proposal Feedback 모두 effective public인 항목만 반환한다. 기본 정렬 `(createdAt ASC,id ASC)`이며 상태 filter는 순서를 바꾸지 않는다.

### `POST /posts/{postId}/proposals`

- Auth, CSRF, Idempotency-Key 필수.
- 인증 principal당 rolling 60분 5건.
- body:

```json
{
  "baseLayoutSnapshotId": "snapshot-id",
  "description": "책상을 창가에서 돌렸습니다.",
  "placements": [
    { "snapshotFurnitureId": "f-id", "xMm": 1500, "yMm": 1200, "rotation": 90 }
  ],
  "publicDisclosureAcknowledged": true,
  "unchangedProposalAcknowledged": false
}
```

모든 furniture placement를 정확히 한 번 보내야 한다. base mismatch, ID 누락/추가/중복, 구조/정의 필드, 충돌은 422다. 전부 unchanged인데 `unchangedProposalAcknowledged=false`이면 422 `UNCHANGED_PROPOSAL_ACKNOWLEDGEMENT_REQUIRED`다. 201은 proposal ID와 FeedbackView를 반환한다.

성공 시 공개 고지 policy version/서버 확인 시각을 Feedback header에 보존한다.

### `GET /posts/{postId}/proposals/{proposalId}`

parent와 Proposal Feedback이 effective public일 때만 200. Post 내용 요약, base Snapshot, Proposal description/placements, FeedbackView를 포함한다. 독립 top-level Proposal route는 두지 않는다.

### `GET /posts/{postId}/proposals/{proposalId}/comparison`

비로그인 허용, 양쪽 effective public 필수. 서버 계산 결과:

```json
{
  "data": {
    "postId": "post-id",
    "proposalId": "proposal-id",
    "baseLayoutSnapshotId": "snapshot-id",
    "snapshot": {},
    "changes": [
      {
        "snapshotFurnitureId": "f-id",
        "name": "책상",
        "moved": true,
        "rotated": true,
        "unchanged": false,
        "original": { "xMm": 1000, "yMm": 1200, "rotation": 0 },
        "proposal": { "xMm": 1500, "yMm": 1200, "rotation": 90 }
      }
    ],
    "allUnchanged": false
  },
  "meta": { "requestId": "req" }
}
```

손상은 409 `COMPARISON_INTEGRITY_ERROR` 또는 500 대신 안전한 409로 반환하고 high-severity 관측 이벤트를 남긴다. 사용자 응답에 내부 ID 차이를 넣지 않는다.

## 5. Feedback 상태 API

### `PUT /posts/{postId}/feedback/{feedbackId}/status`

- Auth, CSRF, Idempotency-Key 필수.
- body: `{ "status":"PLANNED", "expectedStatusRevision":2 }`.
- parent/Feedback effective public을 먼저 요구한다. 숨김/없음/다른 Post 소속은 404.
- public 대상의 Post owner만 성공; 그 외 인증 principal은 403.
- idempotency replay가 아니면 expected revision을 먼저 검사한다. stale은 원하는 값이 current와 같아도 409다.
- revision 일치 + 다른 값: header 갱신, revision +1, event 한 건 생성.
- revision 일치 + 같은 값: 200 `NO_CHANGE`, revision/event 불변.

```json
{
  "data": {
    "result": "UPDATED",
    "feedback": {
      "id": "feedback-id",
      "kind": "PROPOSAL",
      "receptionStatus": "PLANNED",
      "statusRevision": 3,
      "statusChangedAt": "2026-08-07T04:10:00Z",
      "statusChangedByRole": "POST_AUTHOR"
    },
    "eventId": "event-id",
    "postFeedbackCounts": { "OPEN": 2, "ACKNOWLEDGED": 1, "PLANNED": 1, "DECLINED": 0 }
  },
  "meta": { "requestId": "req" }
}
```

status 성공/NO_CHANGE 응답은 같은 transaction 결과를 기준으로 effective public `postFeedbackCounts`를 반환한다. stale은 `409 FEEDBACK_STATUS_REVISION_CONFLICT`이며 UX가 추가 조회 없이 최신 선택을 표시할 수 있도록 다음 안전한 공개 상태만 포함한다.

```json
{
  "error": {
    "code": "FEEDBACK_STATUS_REVISION_CONFLICT",
    "details": {
      "currentFeedback": {
        "id": "feedback-id",
        "kind": "PROPOSAL",
        "receptionStatus": "ACKNOWLEDGED",
        "statusRevision": 3,
        "statusChangedAt": "2026-08-07T04:10:00Z",
        "statusChangedByRole": "POST_AUTHOR"
      },
      "postFeedbackCounts": { "OPEN": 2, "ACKNOWLEDGED": 1, "PLANNED": 0, "DECLINED": 0 }
    }
  }
}
```

충돌 시 parent/Feedback가 더 이상 effective public이면 위 정보를 반환하지 않고 404다.

## 6. Safety API 요약

세부 계약은 `SAFETY_OPERATIONS.md`를 따른다.

| Endpoint | Actor | Idempotency | 결과 |
|---|---|---|---|
| `POST /posts/{id}/withdraw` | Post author | 필수 | own author withdrawal + audit |
| `POST /posts/{postId}/comments/{id}/withdraw` | Comment author | 필수 | Feedback own withdrawal + audit |
| `POST /posts/{postId}/proposals/{id}/withdraw` | Proposal author | 필수 | Feedback own withdrawal + audit |
| `POST /reports` | 로그인 또는 challenge 통과 anonymous | 필수 | Report + audit, 가시성 불변 |
| `GET /ops/reports` | `MODERATOR` 또는 `AUDITOR` | 불필요 | 신고 queue; AUDITOR read-only |
| `GET /ops/reports/{reportId}` | `MODERATOR` 또는 `AUDITOR` | 불필요 | 신고 상세/현재 revision; AUDITOR read-only |
| `PUT /ops/reports/{reportId}/status` | `MODERATOR` | 필수 | claim/release/dismiss/action + event/audit |
| `POST /ops/content/{type}/{id}/takedown` | `MODERATOR` | 필수 | moderation fact + audit |
| `GET /ops/audit-events` | `AUDITOR` 또는 승인된 moderator | 불필요 | append-only audit 읽기 |

withdraw body: `{ "reasonCode":"PRIVACY", "note":null }` 또는 `{ "reasonCode":"OTHER", "note":"직접 입력한 이유" }`. note는 trim한 HTML 없는 plain text다. `OTHER`는 1~500 Unicode code points가 필수이고 다른 reason은 note를 반드시 생략하거나 null로 보내야 한다. 위반은 `422 WITHDRAW_REASON_NOTE_INVALID`다. 같은 author action이 이미 있으면 새 key도 200 `ALREADY_WITHDRAWN`, 새 audit 없음. request hash에는 정규화한 note가 포함되므로 같은 key의 다른 note는 409다. public 응답과 일반 로그는 note를 반환하지 않는다.

takedown body: `{ "reasonCode":"PERSONAL_INFORMATION", "note":"internal plain text <= 500" }`. author withdrawal이 있어도 별도 moderation fact/audit를 기록한다.

report body:

```json
{
  "target": { "type":"PROPOSAL", "id":"proposal-id", "postId":"post-id" },
  "reasonCode":"PERSONAL_INFORMATION",
  "details":"선택 입력, 500 code points 이하",
  "challengeToken":"anonymous only"
}
```

anonymous `challengeToken`은 유효한 서명/issuer/audience/action/expiry 외에 provider issuer 안에서 안정되고 고유한 `jti` claim이 필수다. 누락·형식 오류·재사용은 403 `CHALLENGE_INVALID|CHALLENGE_ALREADY_USED`이며 raw token/jti는 저장하지 않는다. 같은 issuer+jti의 최초 성공과 동일 Idempotency-Key/hash replay만 24시간 보장 창 안에서 허용한다.

### Report 운영 API

`GET /ops/reports?status=OPEN&assignedTo=ME&cursor=...`는 `(status ASC,createdAt ASC,id ASC)` queue를 반환한다. `GET /ops/reports/{reportId}`는 current status/revision, target 최소 metadata, caller 기준 assignment와 status history를 반환한다. MODERATOR와 AUDITOR가 읽을 수 있으나 AUDITOR는 변경할 수 없다. 둘 다 role을 target 조회보다 먼저 검사하며 다른 moderator ID는 기본 projection에서 숨긴다.

`PUT /ops/reports/{reportId}/status` body:

```json
{
  "status": "REVIEWING",
  "expectedRevision": 0,
  "resolutionNote": null,
  "linkedTakedownAuditId": null
}
```

- Auth/CSRF/`MODERATOR`/Idempotency-Key가 필수다.
- idempotency operation은 route와 무관한 고정 enum `UPDATE_REPORT_STATUS`다.
- `OPEN→REVIEWING`은 caller를 assignee로 claim한다. `REVIEWING→OPEN|ACTIONED|DISMISSED`는 현재 assignee만 수행한다. terminal 상태는 변경할 수 없다.
- `ACTIONED`는 같은 report target의 `CONTENT_TAKEN_DOWN` audit ID가 필수다. `DISMISSED`의 `resolutionNote`는 선택적인 internal plain text 1~500 code points이고 public API에는 노출하지 않는다.
- idempotency replay가 아니면 `expectedRevision`을 검사한다. stale/동시 claim 패자는 409 `REPORT_REVISION_CONFLICT`와 internal current `status`, `revision`, `assignedToCaller`만 받는다. 다른 moderator ID는 노출하지 않는다.
- 실제 전이는 header revision +1, `ReportStatusEvent`, `REPORT_STATUS_CHANGED` audit, idempotency 결과를 원자 기록한다. `REVIEWING`에서 같은 상태+정확한 revision은 assignee caller에게만 200 `NO_CHANGE`; 그 외 illegal transition은 409 `REPORT_TRANSITION_INVALID`다.

성공 결과는 `{ "result":"UPDATED", "report": { "id":"...", "status":"REVIEWING", "revision":1, "assignedToCaller":true }, "eventId":"..." }`다. takedown command가 `reportId`와 `expectedReportRevision`을 함께 받는 경우 같은 transaction에서 target 일치 확인과 `ACTIONED` 전이를 수행할 수 있으며, 이때 별도 상태 endpoint 재호출은 필요 없다.

## 7. Snapshot 직접 접근 차단

- `/api/v1/snapshots/{id}`와 `/api/v1/layout-snapshots/{id}` route를 등록하지 않는다.
- Snapshot ID를 알고 있어도 독립 GET은 공통 404다.
- Post/Proposal/Comparison handler가 parent effective visibility를 확인한 뒤 serializer에 Snapshot을 전달한다.
- 일반 repository/service에 `getPublicSnapshot(id)`를 만들지 않는다. `loadSnapshotForPublicParent(postId, optionalProposalId)`처럼 부모 조건을 필수 인자로 둔다.
- ops도 public Snapshot route를 사용하지 않는다. 운영 도구는 별도 내부 권한 service를 통해 최소 metadata만 읽는다.

## 8. R3-A/R4-A API 예약 경계

P0에 v2 쓰기/3D endpoint를 노출하지 않는다. R3-A 승격 시 Draft document의 tagged geometry와 별도 close/reopen command를 추가하되 v1 endpoint 의미를 바꾸지 않는다. close 응답은 wall mapping 전체를 반환한다.

R4-A 승격 시 후보 endpoint는 `GET /posts/{postId}/preview-3d?profileVersion=...`와 Proposal nested variant다. 응답은 파생 DTO/캐시 token이며 Snapshot mutation endpoint가 아니다. 미지원 version/성능 폴백은 2D parent URL을 반환한다.

## 9. P0 Backend 성능 예산

측정 조건은 production-like 단일 리전, API와 DB 같은 리전, 25 동시 사용자, 10 requests/s 지속·30 requests/s 1분 burst, 최대 데이터(가구 20, 구조 8, page 20), API ingress→egress server time이다. 외부 인증 provider 왕복과 클라이언트 렌더 시간은 제외한다.

| 유형 | p95 | p99 | 응답 크기 목표 |
|---|---:|---:|---:|
| Post/Proposal/Comparison GET | 300 ms | 750 ms | 256 KiB 이하 |
| 목록 GET | 250 ms | 600 ms | 256 KiB 이하 |
| Draft GET/PUT | 400 ms | 900 ms | 256 KiB 이하 |
| Comment/Feedback/safety command | 400 ms | 900 ms | 64 KiB 이하 |
| Proposal 생성 | 600 ms | 1,200 ms | 64 KiB 이하 |
| Draft publish | 750 ms | 1,500 ms | 64 KiB 이하 |

전체 5xx 비율은 sustained 구간 0.5% 미만, DB connection pool 대기 p95 50 ms 미만을 목표로 한다. rate-limited 429, 의도된 4xx, idempotent replay는 5xx 계산에서 제외한다. 예산 미달은 기능 삭제보다 query plan/index/serialization profile을 먼저 검토하며 결과는 `TEST_CONTRACT.md` 증거 형식으로 남긴다.
