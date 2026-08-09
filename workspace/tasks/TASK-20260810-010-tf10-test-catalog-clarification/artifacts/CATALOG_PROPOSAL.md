# TF-10 approved test catalog proposal

- Task: `TASK-20260810-010-tf10-test-catalog-clarification`
- Author: Backend Developer
- Date: 2026-08-10
- Status: Proposed — Planner correction applied; Reviewer re-review required
- Consumers after approval: TF-03, TF-06, TF-07, Reviewer

## Purpose and approval boundary

The approved `TEST_CONTRACT.md` trace table mentions undefined `PUB-*` and
`TX-*` ranges. Those strings are placeholders, not test IDs. This proposal
introduces different candidate namespaces with exact cases:

- `PREAD`: public Post/detail/child-list ordering and pagination;
- `FAULT`: Draft publish transaction fault injection.

Until Planner confirms product consistency and Reviewer records Blocker/Major
0, these candidates are not approved IDs, TF-03 completion evidence, skipped
tests, or CI check names. This task does not change `docs/` or implementation.

No global `GET /posts` feed is proposed because the approved API contract does
not define one. `PREAD` covers only the approved Post detail and nested Comment/
Proposal read endpoints.

## Shared deterministic fixture

- Clock: `2026-08-10T00:00:00Z`, advanced explicitly by each case.
- Public Post: `post-p`, owner public profile `author-p`, immutable Snapshot
  `snapshot-p`; hidden/nonexistent controls use different opaque IDs.
- Comments: `comment-01`…`comment-23`; Proposals:
  `proposal-01`…`proposal-23`. Unless overridden, `createdAt` increases by one
  minute and reception status is `OPEN`.
- Same-time fixtures are inserted in reverse ID order to ensure results do not
  inherit insertion order.
- Page limit is 20. A case uses the opaque `nextCursor` returned by the previous
  response and never constructs a valid cursor client-side.
- Visibility changes use approved append-only withdrawal/takedown facts; they
  never mutate Post, Snapshot, Comment, Proposal, or placement content.
- Transaction fault points exist only in the test repository adapter. A client
  request cannot set or discover a fault-point field.

## Public read/list/time-order candidates

| Candidate ID | Exact request and input | Expected result | Requirement mapping | Evidence owner |
|---|---|---|---|---|
| `PREAD-01` | Anonymous `GET /api/v1/posts/post-p`; fixture has one effective-public and one withdrawn Feedback in every reception status. | 200; title/description/public author/createdAt, complete `PublicSnapshotV1`, child URLs, and counts of effective-public Feedback only. No direct Snapshot URL or private/audit fields. | FR-07, FR-10; NFR-01, NFR-02 | TF-03 API integration |
| `PREAD-02` | Anonymous first and continuation requests to `/posts/post-p/comments` with 22 visible Comments and omitted `limit`. | Page 1 is `comment-01`…`comment-20`, `limit=20`, non-null cursor; page 2 is `comment-21`,`comment-22`, null cursor. Combined IDs are exact once in `(createdAt ASC,id ASC)` order. | FR-08; NFR-01 | TF-03 DB/API integration |
| `PREAD-03` | Three visible Comments have identical `createdAt` and IDs `comment-a < comment-b < comment-c`, inserted `c,b,a`. | 200 ordered `a,b,c`; repeated reads return the same order and timestamp bytes. | FR-08; NFR-01 | TF-03 DB/API integration |
| `PREAD-04` | `/comments?receptionStatus=PLANNED` over interleaved OPEN/PLANNED rows spanning two pages. | 200; only PLANNED rows, still `(createdAt ASC,id ASC)`; no duplicates/omissions and filter does not alter order. | FR-08, FR-20; NFR-01 | TF-03 API integration |
| `PREAD-05` | Post detail plus Comment list where one Comment is author-withdrawn and another moderator-taken-down before the read. | Hidden rows are absent; visible ordering is compacted without gaps/placeholder metadata; Post `feedbackCounts` equals the effective-public rows returned by status-filtered lists. | FR-07, FR-15, FR-20; NFR-02 | TF-03 API/security integration |
| `PREAD-06` | Anonymous first and continuation requests to `/posts/post-p/proposals` with 22 visible Proposals and omitted `limit`. | Page 1 is `proposal-01`…`proposal-20`; page 2 is `proposal-21`,`proposal-22`; exact-once `(createdAt ASC,id ASC)`, limit 20, final cursor null. | FR-09, FR-10; NFR-01 | TF-03 DB/API integration |
| `PREAD-07` | Three visible Proposals share one `createdAt`, IDs `proposal-a < proposal-b < proposal-c`, reverse insertion order. | 200 ordered `a,b,c`; each item retains its immutable `baseLayoutSnapshotId=snapshot-p`. | FR-09, FR-10; NFR-01 | TF-03 DB/API integration |
| `PREAD-08` | `/proposals?receptionStatus=ACKNOWLEDGED` over interleaved statuses spanning two pages. | 200; only ACKNOWLEDGED rows, exact-once ascending tuple order; every public FeedbackView reports the selected status without actor ID/audit history. | FR-09, FR-10, FR-20; NFR-02 | TF-03 API integration |
| `PREAD-09` | For each nested list: omitted limit, `limit=20`, `limit=21`, malformed cursor, and a Comment cursor supplied to the Proposal endpoint. | Omitted/20 return at most 20. Limit 21, malformed cursor, and cross-resource cursor return 400 safe envelopes with requestId and no row/state leakage. | FR-07, FR-08, FR-09; NFR-02, NFR-04 | TF-03 API/security integration |
| `PREAD-10` | Start with 21 visible rows, read first 20, then create row 22 at a later controlled server time before following the cursor; run once for Comments and once for Proposals. | Continuation returns rows 21 then 22, with no prior-page duplicate or omission. A refresh returns the full 22-row ascending sequence. | FR-08, FR-09; NFR-01 | TF-03 DB concurrency/API integration |
| `PREAD-11` | Start with 22 visible rows, read first 20, withdraw row 21, then follow the cursor; run for Comment and Proposal lists. | Continuation excludes row 21 and returns row 22 once; it exposes no withdrawn state/reason. Post remains public and refreshed counts/lists agree. | FR-07, FR-10, FR-15; NFR-02 | TF-03 DB/API security integration |
| `PREAD-12` | Repeat Post detail, Comment pages, Proposal pages, Proposal detail, and comparison GETs against a fixed fixture while recording domain/audit/event/idempotency row counts and the persisted entity timestamps, immutable Snapshot/layout payload and hash, and Proposal base IDs returned by the public projections. | All GETs are read-only: zero new/updated/deleted domain, audit, event, or idempotency rows. Persisted entity timestamps and the immutable Snapshot/layout payload, hash, and Proposal base IDs are byte-stable. Per-request `meta.requestId` and any dynamic transport/response timestamp are explicitly excluded from byte-stability comparison. | FR-07, FR-10, FR-11; NFR-01, NFR-04 | TF-03 DB/API integration |

## Publish transaction fault candidates

Every case sends the same valid owner request:

`POST /api/v1/drafts/draft-active/publish` with current `expectedRevision`, a
new valid `Idempotency-Key`, CSRF/session credentials, and public-disclosure
acknowledgement. Before each run, the Draft is ACTIVE and no Snapshot/Post/audit/
idempotency success exists. After the injected failure, assertions are:

1. safe 503 test envelope with requestId;
2. Draft remains byte-for-byte ACTIVE at the original revision/updatedAt with
   null `publishedPostId/publishedAt`;
3. zero rows from that attempt remain in Snapshot header/children, Post,
   `DRAFT_PUBLISHED` audit, and idempotency success;
4. retry with the same key after disabling the fault returns one 201 result and
   exactly one logical Snapshot/Post/audit/idempotency result.

| Candidate ID | Exact test-only injected input | Additional expected result | Requirement mapping | Evidence owner |
|---|---|---|---|---|
| `FAULT-01` | Throw `AFTER_SNAPSHOT_HEADER_INSERT` before the first Snapshot child batch. | Header rollback; no child rows or later write stages. | FR-06, FR-12; NFR-04 | TF-03 PostgreSQL/API integration |
| `FAULT-02` | For separate table-driven variants, throw after the first persisted wall, structure, furniture, and placement batch. | Header and every partial child batch rollback in every variant; no orphan child/FK residue. | FR-06, FR-12; NFR-01, NFR-04 | TF-03 PostgreSQL/API integration |
| `FAULT-03` | Throw `AFTER_POST_INSERT` after Post links the Snapshot/Draft but before Draft terminal update. | Snapshot/Post and relationship rows rollback; Draft remains publishable ACTIVE. | FR-06, FR-12; NFR-04 | TF-03 PostgreSQL/API integration |
| `FAULT-04` | Throw `AFTER_DRAFT_TERMINAL_UPDATE` before success idempotency/audit writes. | Draft state/revision/timestamps and Snapshot/Post all rollback; retry is not treated as ALREADY_PUBLISHED. | FR-06, FR-12; NFR-04 | TF-03 PostgreSQL/API integration |
| `FAULT-05` | Four table-driven variants: immediately before and after idempotency success insert, and immediately before and after `DRAFT_PUBLISHED` audit insert. | No partial success record or audit survives any failure; a failure after either insert still rolls back the whole transaction and retry creates exactly one of each. | FR-06, FR-12, FR-15; NFR-04, NFR-06 | TF-03 PostgreSQL/API integration |

## Duplicate and overlap review

### Identifier check

- Candidate count: 17 (`PREAD` 12 + `FAULT` 5).
- Candidate IDs are unique within this proposal.
- Exact candidate intersection with IDs already present in approved
  `docs/api/TEST_CONTRACT.md`: zero.
- No candidate ID starts with placeholder prefix `PUB-` or `TX-`.
- No candidate renumbers an approved suite.

Mechanical check performed against the approved document:

```text
candidate_count=17
candidate_unique=17
approved_exact_intersection=0
placeholder_candidate_count=0
```

### Semantic overlap disposition

| Existing approved evidence | Relationship | Double-counting rule |
|---|---|---|
| AUTH-05/06/08/09 | General anonymous/public/hidden/parent-path authorization; does not define list page tuples, equal-time ordering, limits, or live visibility changes. | Keep AUTH as authorization evidence; PREAD supplies list/time evidence only. |
| SAFE-04/17 | Parent cascade and immediate stale-read prevention. | PREAD-05/11 assert child-list compaction/count/order; they do not replace SAFE evidence. |
| PROP-10/12, CMP-07/08 | Proposal race/immutability/comparison visibility and read-only comparison. | PREAD uses public collection/detail behavior; CMP/PROP remain required separately. |
| DRAFT-09 | Approved umbrella: failure at every publish point rolls back. | FAULT cases are the exact point-by-point fixture expansion of DRAFT-09, not five additional logical guarantees. Report DRAFT-09 PASS only when every FAULT variant passes. |
| IDEM-08 and SAFE-09 | Generic rollback idempotency and safety-audit failure. | FAULT verifies the Draft publish aggregate specifically; generic suites remain independently required. |

## Proposed trace replacement after approval

- Replace the undefined public placeholder range in the trace with
  `PREAD-01~12`, retaining PROP/AUTH/SAFE/CMP mappings already defined.
- Replace the undefined transaction placeholder range with `FAULT-01~05` and
  retain `DRAFT-09` as the umbrella case whose PASS requires all FAULT variants.
- TF-03 may map implementation files and CI artifacts to these IDs only after
  Reviewer approval and the later authorized `docs/` synchronization handoff.

## Planner consistency questions

Planner should explicitly confirm:

1. no global public Post feed is required by P0;
2. public Comment/Proposal lists are live keyset-style reads rather than frozen
   membership snapshots (only the owner Draft list is frozen);
3. later-created rows with a tuple after the continuation boundary may appear
   on the next page, while newly hidden rows must disappear immediately;
4. cross-resource opaque cursors fail with the existing safe 400 contract;
5. fault-point names remain test-only and introduce no API field or product
   behavior.

Any different answer changes API/product semantics and requires a separate
decision before Reviewer catalog approval.
