# MVP Backend 도메인 모델 계약

- 태스크: `TASK-20260807-003-backend-contract`
- 상태: 협업 검토용 초안
- 기준: 승인된 `docs/product/*`, DEC-002~008
- 범위: P0 구현 계약과 R3-A/R4-A 확장 경계. 실제 ORM/DB 제품 선택은 구현 태스크에서 한다.

## 1. 공통 타입과 규칙

| 타입 | 계약 |
|---|---|
| ID | 서버가 생성하는 opaque UUID 문자열. 클라이언트는 형식·순서에 의미를 부여하지 않는다. |
| 시간 | 서버 생성 UTC RFC 3339. 공개 목록은 `(createdAt, id)`, 내 Draft 목록은 `(updatedAt, id)` 복합 키를 사용한다. |
| 길이/좌표 | JSON 정수 mm, 저장소 signed 64-bit 정수. 부동소수점 좌표를 받지 않는다. |
| 회전 | 시계방향 `0 | 90 | 180 | 270`. |
| 텍스트 길이 | 앞뒤 공백 제거 후 Unicode code point 수. Unicode 정규화로 사용자의 내용을 바꾸지 않는다. HTML 입력은 허용하지 않는다. |
| 버전 | `revision`, `statusRevision`은 0부터 시작하는 단조 증가 signed 64-bit 정수다. |
| 해시 | SHA-256. JSON은 서버 정규화 뒤 RFC 8785 JCS와 동등한 결정적 직렬화를 사용한다. |

소유자와 작성자는 요청 body의 ID가 아니라 인증 middleware가 제공한 `principal.userId`로만 정한다. 모든 FK는 같은 논리 tenant인 본 서비스 데이터만 가리키며, 사용자 삭제 정책이 확정되기 전에는 소유 콘텐츠 FK를 cascade hard delete하지 않는다.

## 2. Aggregate 관계

```text
UserPrincipal 1 ── * Draft ── publish ── 1 LayoutSnapshot ── 1 Post
                                                ▲                │
                                                │                ├── * Feedback ── 1 Comment
                                                │                │              └─ 1 Proposal
                                                └── Proposal.baseLayoutSnapshotId

Feedback 1 ── * FeedbackStatusEvent
Post/Feedback ── 0..1 AuthorWithdrawalFact
Post/Feedback ── 0..1 ModerationTakedownFact
Post/Comment/Proposal ── * Report
Report 1 ── * ReportStatusEvent
모든 command ── 0..1 IdempotencyRecord
안전/운영 command ── * AuditEvent
```

`LayoutSnapshot`, Post 내용, Comment 내용, Proposal 내용/배치는 P0에서 불변이다. 변경 가능한 축은 Draft 문서/revision, Feedback의 reception status, 그리고 내용과 독립된 안전 가시성 기록뿐이다.

## 3. Draft

### 3.1 필드

| 필드 | 타입/제약 |
|---|---|
| `id` | ID, PK |
| `ownerId` | User ID, 필수, 변경 불가 |
| `state` | `ACTIVE | PUBLISHED`, 기본 `ACTIVE` |
| `revision` | int64, 기본 0, ACTIVE의 성공 PUT마다 +1 |
| `snapshotSchemaVersion` | int, P0은 `1` |
| `document` | 아래 Draft document. 불완전·도메인 invalid 상태 저장 가능 |
| `publishedPostId` | nullable Post ID, PUBLISHED에서만 필수·유일 |
| `createdAt`, `updatedAt`, `publishedAt` | 서버 시간 |

DB 제약은 `(state='ACTIVE' AND publishedPostId IS NULL) OR (state='PUBLISHED' AND publishedPostId IS NOT NULL)`이며 `publishedPostId`에 unique index를 둔다. PUBLISHED 전이는 되돌리지 않는다.

Draft row의 `snapshotSchemaVersion`은 document의 같은 필드와 항상 같아야 하며 API 입력에서 별도로 두 값을 받지 않는다. 저장소 column은 decoder/index 선택용으로 document에서 추출한다.

### 3.2 Draft document v1

```json
{
  "snapshotSchemaVersion": 1,
  "geometry": {
    "version": 1,
    "kind": "RECTANGLE",
    "widthMm": 4000,
    "depthMm": 3000
  },
  "structures": [
    {
      "draftStructureId": "opaque-id",
      "kind": "DOOR",
      "wallRef": { "kind": "RECTANGLE_SIDE", "side": "TOP" },
      "offsetMm": 600,
      "widthMm": 900
    }
  ],
  "furniture": [
    {
      "draftFurnitureId": "opaque-id",
      "name": "책상",
      "note": "",
      "widthMm": 1200,
      "depthMm": 600,
      "placement": { "xMm": 1000, "yMm": 1200, "rotation": 0 }
    }
  ],
  "publication": { "title": "작업실 배치", "description": "" }
}
```

빈 Draft는 `geometry: null`, 빈 배열, 빈 publication 필드를 가질 수 있다. Draft 저장은 JSON 타입·payload 크기·ID 중복 같은 구조적 오류만 거절한다. 치수 누락, 충돌, 가구 0개 같은 publish 불가 사유는 저장하고 `validation.publishable=false`로 반환한다.

P0 한도는 구조 요소 문 0~4/창 0~4, 가구 0~20, 이름 100자, 메모 500자, 제목 120자, 설명 5,000자다. 서버 요청 body 상한은 UTF-8 256 KiB다.

### 3.3 내 Draft 목록 projection

내 목록은 수정 중인 작업을 먼저 재진입시키는 이번 사용자 지시에 따라 `(updatedAt DESC, id DESC)`로 고정한다. 첫 page에서 owner/filter에 해당하는 `(draftId, sortUpdatedAt)` membership을 서버 측 단기 list snapshot으로 고정한다. 서명 cursor는 owner/filter에 묶인 `listSnapshotId`, 마지막 tuple, 15분 expiry를 포함한다. 후속 page는 frozen membership을 한 번에 Draft/Post projection과 join하므로 목록 도중 row가 갱신돼도 최초 snapshot의 ID가 중복·누락되지 않는다. 만료 cursor는 400이고 새로고침은 새 snapshot을 만들어 최근 저장 row를 첫 page로 올린다.

목록 row는 document 전체를 직렬화하지 않는 discriminated projection이다. ACTIVE는 방 폭/깊이 nullable summary, 가구·구조 수, `updatedAt`, publishable/issueCount와 편집 URL을 포함한다. PUBLISHED는 `publishedAt`과 연결 Post의 ID·제목·생성 시각·URL을 포함한다. 두 분기는 단일 projection query로 채우며 item별 추가 조회를 금지한다. 정확한 wire DTO는 `API_CONTRACT.md` 3절을 따른다.

## 4. Geometry와 충돌

### 4.1 tagged geometry

```text
GeometryV1 = { version: 1, kind: RECTANGLE, widthMm, depthMm }
GeometryV2 = { version: 2, kind: ORTHOGONAL_POLYGON, vertices[] }  // R3-A 후보
```

version-kind 조합이 알려진 decoder와 다르면 쓰기는 `422 UNSUPPORTED_GEOMETRY_VERSION`, 이미 저장된 읽기 손상은 안전한 오류와 관측 이벤트로 처리한다. `snapshotSchemaVersion`은 Snapshot envelope를, `geometry.version`은 방 외곽 표현만 버전 관리한다. 기존 v1 Draft/Snapshot을 제자리에서 v2로 바꾸지 않는다.

### 4.2 Rectangle v1

- 폭·깊이: 각각 1,000~20,000 mm.
- 원점 `(0,0)`, +x 오른쪽, +y 아래.
- 벽 offset 시작점은 clockwise: TOP 좌상단, RIGHT 우상단, BOTTOM 우하단, LEFT 좌하단.
- 구조 폭은 100 mm 이상이며 `offset >= 0`, `offset + width <= wall length`다.
- 구조 keep-clear는 벽에서 실내로 800 mm인 반개방 직사각형이다.

가구의 회전 후 점유 크기는 rotation 0/180에서 `(width, depth)`, 90/270에서 `(depth, width)`다. 점유 영역은 `[x,x+w) × [y,y+h)`이다. 방 경계나 다른 사각형의 변 접촉은 허용하고 양의 면적 교차만 충돌이다.

서버 검증 순서는 다음과 같다.

1. 형식·범위·중복 ID 검증.
2. 구조 wall range와 **같은 wall ID를 참조하는 구조끼리만** keep-clear 상호 중첩 검증.
3. 각 가구의 방 포함 검증.
4. 가구 쌍의 양의 면적 교차 검증.
5. 가구와 keep-clear의 양의 면적 교차 검증.

오류 코드는 `OUT_OF_BOUNDS`, `FURNITURE_OVERLAP`, `STRUCTURE_OVERLAP`이며 source/target ID를 함께 반환한다. 모든 덧셈과 끝점 계산은 64-bit checked arithmetic을 사용한다.

다른 벽의 keep-clear가 코너에서 양의 면적으로 겹치는 것은 구조 간 오류가 아니다. 단, 각 keep-clear의 합집합은 계속 가구 금지 영역이므로 가구가 어느 영역과든 양의 면적으로 교차하면 `STRUCTURE_OVERLAP`이다. 변 접촉은 같은 벽/다른 벽 모두 허용한다. GeometryV2도 canonicalization 뒤 동일한 `snapshotWallId` 그룹에만 이 규칙을 적용한다.

### 4.3 R3-A GeometryV2 승격 경계

R3-A 전에는 v2 쓰기 endpoint를 활성화하지 않는다. 구현 시 다음을 모두 만족해야 한다.

- 마지막 꼭짓점을 반복하지 않는 4~12개의 짝수 vertices.
- 각 edge 최소 100 mm, x/y 중 정확히 하나만 변함.
- 0 길이, 연속 공선, 즉시 180도 역행, 중복 vertex, 비인접 edge 교차/접촉 거절.
- 화면 좌표 clockwise winding, `minX=minY=0`, `(y,x)` 최소 vertex 시작으로 canonicalize.
- bounding box 각 변 1,000~20,000 mm, 단일 ring, hole 없음.
- 가구 사각형 내부가 polygon 밖과 양의 면적으로 교차하면 invalid; 경계 접촉 허용.
- keep-clear는 canonical inward normal로 800 mm extrude한 뒤 room polygon과 clip.

Draft의 각 순차 벽은 불변 `draftWallId`를 가진다. 명시 폐합 결과는 `{draftWallId, canonicalEdgeIndex, canonicalDirection}` 전부를 반환한다. `draftWallId`는 공개 Snapshot에서 동일 값의 `snapshotWallId`가 되며 index/hash에서 다시 생성하지 않는다. 방향 반전 구조 offset은 `wallLength - oldOffset - width`로 같은 트랜잭션에서 변환·재검증한다. 삭제 wall을 참조하는 구조는 dangling으로 보존하고 공개만 차단한다.

## 5. LayoutSnapshot

### 5.1 필드와 자식

| 모델 | 핵심 필드 |
|---|---|
| `LayoutSnapshot` | `id`, `snapshotSchemaVersion`, tagged `geometry`, `geometryHash`, `createdAt`, `createdBy` |
| `SnapshotWall` | `(snapshotId, snapshotWallId)` 복합 PK, side 또는 canonical edge 좌표/방향/길이 |
| `SnapshotStructure` | `(snapshotId, snapshotStructureId)` PK, `snapshotWallId` FK, kind, offset, width, keep-clear 파생 규칙 버전 |
| `SnapshotFurniture` | `(snapshotId, snapshotFurnitureId)` PK, name, note, width, depth |
| `SnapshotPlacement` | `(snapshotId, snapshotFurnitureId)` PK/FK, x, y, rotation |

Snapshot은 방·벽·구조·가구 정의·모든 placement를 자체 포함하고 Draft 자식이나 변경 가능한 사용자 가구를 참조하지 않는다. Snapshot과 자식은 생성 뒤 UPDATE/DELETE하지 않는다. 애플리케이션 DB role 권한 또는 immutable trigger로 이를 방어하며, 물리 보존/개인정보 삭제는 별도 승인된 보존 정책을 따른다.

P0 Rectangle도 네 개의 `SnapshotWall`을 생성한다. 외부 Snapshot 응답의 구조 요소는 `snapshotWallId`를 참조하며 side를 함께 제공할 수 있다.

## 6. Post

| 필드 | 타입/제약 |
|---|---|
| `id` | PK |
| `ownerId` | 인증 principal, 변경 불가 |
| `layoutSnapshotId` | Snapshot FK, unique, 변경 불가 |
| `sourceDraftId` | Draft FK, unique, 변경 불가 |
| `title`, `description` | 공개 시 정규화한 불변 plain text |
| `publicDisclosurePolicyVersion`, `publicDisclosureAcknowledgedAt` | 공개 고지 확인 증빙, 서버가 publish 시 기록 |
| `authorWithdrawal` | nullable `AuthorWithdrawalFact`, P0 복원 없음 |
| `moderationTakenDownAt/By/Reason` | nullable, P0 복원 없음 |
| `createdAt` | 서버 시간 |

Post own public은 두 안전 기록이 모두 없을 때다. Post의 effective public은 own public과 동일하다. Post가 숨겨져도 Snapshot/자식 row를 변경하지 않는다.

Draft→Snapshot→Post는 하나의 트랜잭션이다. `(sourceDraftId)`와 `Draft.publishedPostId` 유일성이 동일 Draft의 중복 Post를 영구 차단한다.

## 7. Feedback, Comment, Proposal

### 7.1 Feedback header

| 필드 | 타입/제약 |
|---|---|
| `id` | PK |
| `postId` | Post FK, 변경 불가 |
| `authorId` | 생성 principal, 변경 불가 |
| `kind` | `COMMENT | PROPOSAL`, 변경 불가 |
| `receptionStatus` | `OPEN | ACKNOWLEDGED | PLANNED | DECLINED`, 기본 OPEN |
| `statusRevision` | int64, 기본 0 |
| `statusChangedAt` | 생성 시 createdAt; 실제 변경 시 갱신 |
| `statusChangedBy` | 최초 OPEN은 null, 이후 Post owner ID |
| `publicDisclosurePolicyVersion`, `publicDisclosureAcknowledgedAt` | Comment/Proposal 공개 고지 확인 증빙 |
| `authorWithdrawal` | nullable `AuthorWithdrawalFact` |
| `moderationTakenDownAt/By/Reason` | nullable |
| `createdAt` | 서버 시간 |

Feedback own public은 두 안전 기록이 없을 때이고, `effectivePublic = post.effectivePublic && feedback.ownPublic`이다. 부모 회수는 header의 own visibility/reception을 바꾸지 않는다.

### 7.2 Comment

`Comment(id, feedbackId UNIQUE FK, body)`이며 Feedback kind는 COMMENT여야 한다. body는 trim 뒤 1~1,000 code points plain text다. Feedback+Comment+idempotency 결과는 한 트랜잭션에서 생성한다. P0 UPDATE/DELETE는 없다.

### 7.3 Proposal

`Proposal(id, feedbackId UNIQUE FK, postId, baseLayoutSnapshotId, description)`과 `ProposalPlacement(proposalId, baseLayoutSnapshotId, snapshotFurnitureId, x, y, rotation)`으로 구성한다.

- `(postId, baseLayoutSnapshotId)`는 `Post(id, layoutSnapshotId)`를 복합 FK로 참조한다.
- placement의 `(baseLayoutSnapshotId, snapshotFurnitureId)`는 SnapshotFurniture 복합 FK를 참조한다.
- description은 trim 뒤 1~2,000 code points다.
- 모든 원본 snapshotFurnitureId가 정확히 한 번 존재해야 한다. 누락·추가·중복을 트랜잭션 내 집합 비교로 거절한다.
- geometry/벽/구조/가구 정의는 Proposal 요청에서 받지 않는다.
- 원본과 모든 placement가 같아도 유효하다.
- Feedback+Proposal+placements+idempotency 결과는 한 트랜잭션이다.

Feedback subtype은 생성 service/repository 한 경로에서만 만든다. 저장소는 Comment/Proposal 각각의 `feedbackId` unique FK에 더해 deferred constraint trigger(또는 동일 강도의 DB guard)로 commit 시 `kind=COMMENT`이면 Comment만 정확히 하나, `kind=PROPOSAL`이면 Proposal만 정확히 하나임을 양방향 검사한다. subtype 누락, kind 불일치, 두 subtype 동시 연결은 commit을 거절한다.

### 7.4 FeedbackStatusEvent

`(id, feedbackId, fromStatus, toStatus, actorId, revision, occurredAt, requestId)` append-only다. `(feedbackId, revision)`은 unique다. 상태가 실제로 바뀔 때만 current header 갱신과 같은 트랜잭션으로 event를 만든다. 같은 상태 요청은 statusRevision/event를 바꾸지 않는다.

상태 변경 조건은 Post와 Feedback이 effective public, actor가 Post owner, 요청 `expectedStatusRevision`이 current와 같음이다. 성공 변화는 revision +1이다.

## 8. 비교

비교는 저장 aggregate가 아닌 읽기 모델이다. Proposal의 base Snapshot과 placement를 `snapshotFurnitureId`로 조인한다.

- `moved = original.x != proposal.x || original.y != proposal.y`
- `rotated = original.rotation != proposal.rotation`
- 둘 다 false면 `unchanged=true`.

누락/추가 ID, base Snapshot 불일치, 미지원 geometry version은 비교를 제공하지 않고 정합성 오류를 관측한다. 비교는 어떤 row도 수정하지 않는다.

## 9. 안전 가시성, Report, Audit

작성자 withdrawal과 운영자 takedown은 독립된 사실이다. 어느 순서로도 함께 기록할 수 있고 P0에서 복원하지 않는다. 외부 가시성은 둘 중 하나만 있어도 false다. 운영자 표시가 필요하면 takedown 사유를 우선하지만 두 audit을 모두 보존한다.

`AuthorWithdrawalFact(id, targetType, targetId, actorId, reasonCode, reasonNote?, occurredAt, requestId)`는 target당 하나다. `reasonNote`는 trim한 plain text이며 `OTHER`일 때만 1~500 code points로 필수이고 다른 code에서는 null이어야 한다. 공개 DTO와 application log에는 포함하지 않는다.

`Report(id, reporterUserId?, anonymousScopeId?, targetType, targetId, reasonCode, details?, status, revision, assignedModeratorId?, statusChangedAt, linkedTakedownAuditId?, createdAt)`를 사용한다. target은 POST/COMMENT/PROPOSAL 중 하나이며 생성 시 effective public이어야 한다. Report 생성은 콘텐츠 가시성을 즉시 바꾸지 않는다. 초기 상태/revision은 `OPEN/0`이다.

허용 전이는 `OPEN→REVIEWING`, `REVIEWING→OPEN|ACTIONED|DISMISSED`이며 ACTIONED/DISMISSED는 P0 terminal이다. OPEN→REVIEWING은 actor를 assignee로 기록한다. REVIEWING의 release/resolve는 해당 assignee만 수행한다. ACTIONED는 같은 target을 가리키는 `CONTENT_TAKEN_DOWN` audit ID가 필수다. 각 실제 전이는 `revision + 1`과 `ReportStatusEvent(id, reportId, fromStatus, toStatus, actorId, revision, linkedTakedownAuditId?, occurredAt, requestId)`를 같은 transaction에서 append하며 `(reportId, revision)`은 unique다.

`AuditEvent(id, action, actorType, actorId?, targetType, targetId, reasonCode, reasonNote?, requestId, idempotencyRecordId, metadata, occurredAt, policyVersion)`는 append-only다. author withdrawal audit의 `reasonNote`만 제한된 감사 저장소에 동일 정규화 값으로 보존하며 AUDITOR와 승인된 incident access만 읽는다. public API, 일반 운영 목록, application/access log에는 노출하지 않는다. 그 밖의 콘텐츠 본문, 정확한 주소, raw IP, challenge token을 넣지 않는다.

## 10. IdempotencyRecord

| 필드 | 계약 |
|---|---|
| `scopeId` | 인증은 `user:{userId}`, 비로그인 report는 `anon-challenge:{SHA256(issuer + NUL + jti)}` |
| `operation` | endpoint별 고정 enum |
| `key` | 8~128자 printable ASCII, `(scopeId, operation, key)` unique |
| `requestHash` | method + route template + 정규화 body의 SHA-256 |
| `resultStatus/resultCode/resourceId/eventId` | 재응답용 최소 결과 |
| `createdAt/expiresAt` | 최소 24시간 보존 |

같은 scope/operation/key와 같은 hash는 저장된 command 결과를 반환하고 새 row/audit/rate-limit 사용량을 만들지 않는다. 다른 hash는 `409 IDEMPOTENCY_KEY_REUSED`다. 생성 응답은 민감한 본문 대신 ID와 상태만 보관한다. resource가 이후 숨겨져도 재시도 command ID는 같은 principal에 반환될 수 있으나, 후속 public GET은 현재 effective visibility에 따라 404다.

비로그인 신고 challenge의 서명된 `jti`는 P0 필수이며 provider issuer 안에서 고유하고 동일 token 재검증 때 안정적이어야 한다. 서버는 `(issuer, SHA256(jti))` single-use marker를 최소 멱등 보장 창인 24시간 유지한다. 성공 idempotency record가 있으면 만료 뒤 같은 key/hash replay를 먼저 반환하지만, record가 없는 누락·중복 jti 또는 이미 다른 key가 소비한 jti는 거절한다. token 원문과 raw jti는 저장하지 않는다.

## 11. 트랜잭션과 잠금

| 명령 | 원자적 범위 |
|---|---|
| Draft 생성/PUT | owner 확인, idempotency, expected revision 조건부 갱신, validation summary |
| publish | Draft row lock, owner/state/revision 검증, Snapshot 전체, Post, Draft PUBLISHED, `DRAFT_PUBLISHED` audit, idempotency |
| Comment 생성 | Post effective public 확인, Feedback OPEN, Comment, idempotency |
| Proposal 생성 | Post/Snapshot 확인, 완전 placement 검증, Feedback OPEN, Proposal/placements, idempotency |
| Feedback status PUT | Post owner/effective public/statusRevision 조건, header, event, idempotency |
| withdraw/takedown | actor 권한, 독립 safety fact, audit, idempotency |
| report | target effective public, challenge/limit, Report, audit, idempotency |
| Report status PUT | moderator/assignee, expected revision, header, status event, audit, idempotency; ACTIONED면 target 일치 takedown audit FK |

DB 기본 격리는 read committed여도 되지만 조건부 UPDATE, unique/FK/check 제약과 필요한 row lock으로 lost update/TOCTOU를 차단한다. serialization/deadlock은 최대 2회 bounded retry 후 안전한 409/503으로 반환하며 동일 idempotency record가 중복 결과를 만들지 않아야 한다.

## 12. 인덱스

- Draft `(ownerId, updatedAt DESC, id DESC)`와 state filter용 `(ownerId, state, updatedAt DESC, id DESC)`; 단기 list snapshot membership `(listSnapshotId, sortUpdatedAt DESC, draftId DESC)`.
- Post `(createdAt DESC, id DESC)`, unique `sourceDraftId`, unique `layoutSnapshotId`.
- Feedback `(postId, createdAt ASC, id ASC)`, `(postId, receptionStatus, createdAt, id)`.
- Comment/Proposal unique `feedbackId`; Proposal `(postId, createdAt, id)`.
- Visibility flags의 effective public 조회용 partial index.
- Report `(status, createdAt, id)`, `(assignedModeratorId, status, createdAt, id)`; ReportStatusEvent unique `(reportId, revision)`; Audit `(targetType, targetId, occurredAt, id)`.
- Idempotency unique `(scopeId, operation, key)`와 cleanup용 `expiresAt`.

## 13. 마이그레이션과 롤백

초기 구현 순서는 Draft → Snapshot/자식 → Post → Feedback/Comment/Proposal → status event → idempotency/safety/report/audit → 인덱스/immutable guard다. 한 migration에서 대용량 backfill과 NOT NULL/unique 강화를 동시에 수행하지 않는다.

향후 버전은 expand/backfill/validate/contract 순서를 따른다. `snapshotSchemaVersion`/geometry decoder를 추가한 배포는 구 decoder를 제거하지 않는다. application rollback은 새 테이블/컬럼과 불변 Snapshot을 남긴 채 구 코드가 읽을 수 있는 호환 범위로만 수행한다. 테이블 drop, Snapshot/Proposal hard delete, event/audit truncate를 포함한 down migration은 비어 있는 개발 환경 외에는 금지한다.

OQ-05의 Audit/Report 보존 기간은 아직 승인되지 않았다. migration은 nullable `retentionPolicyVersion`과 cleanup 대상 index까지만 준비하고 destructive cleanup scheduler/feature flag는 비활성으로 배포한다. Planner가 공유 결정을 승인하기 전에는 Audit 또는 Report details를 기간 기준으로 삭제하지 않으며, rollback도 임의 보존값을 활성화하지 않는다.

## 14. R4-A 파생 모델 경계

R4-A는 DB aggregate를 추가하거나 Snapshot을 수정하지 않는다. version별 canonical boundary adapter와 `previewProfileVersion`으로 방 shell/가구 footprint prism DTO를 만든다. 파생 cache key는 `(snapshotId, geometry.version, previewProfileVersion, rendererVersion)`이며 실제 가구 높이·자산·문창 opening·안전 판정은 포함하지 않는다.
