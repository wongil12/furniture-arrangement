# TF-10 Planner consistency review

- Reviewer 대상: `CATALOG_PROPOSAL.md`의 `PREAD-01~12`, `FAULT-01~05`
- Date: 2026-08-10
- Result: 승인된 제품·API·test 계약과의 경계를 확인했다. 아래 **decision required** 항목은 해결 전 candidate를 승인 ID/CI PASS로 승격하지 않는다.

## Confirmed boundaries

| Question | Planner finding | Existing basis | Catalog consequence |
|---|---|---|---|
| 1. P0 global public Post feed | 현재 승인 API에는 `GET /posts`가 없고 detail 및 nested child-list route만 있다. 이것은 **현재 catalog 범위의 확정**이지, 향후 P0/P1 feed를 영구 배제하는 제품 결정은 아니다. | `API_CONTRACT.md` 4절 | `PREAD`는 `GET /posts/{postId}`와 nested Comment/Proposal routes만 다룬다. global feed candidate를 추가하지 않는다. 새 route는 별도 결정/contract 절차가 필요하다. |
| 2. child-list ordering/filter | effective-public child만 반환하고 Comment/Proposal 모두 `(createdAt ASC,id ASC)`이며 Proposal status filter는 순서를 바꾸지 않는다. owner Draft만 server-side frozen membership을 명시한다. | `API_CONTRACT.md` 1.2·4절, `DOMAIN_MODEL.md` 3.3, DEC-009 | `PREAD-02~08`의 tuple ordering, equal-time ID tie-break, filter non-reorder 및 opaque cursor 입력은 기존 계약과 일치한다. public child list에 Draft snapshot semantics를 이식하지 않는다. |
| 3. immediate visibility | own/parent effective-public이 아니면 public API는 404이고, withdraw/takedown은 즉시 public API에서 숨긴다. | DEC-002/003/007/008, `API_CONTRACT.md` 4절, SAFE-04/17 | `PREAD-05/11`의 hidden row exclusion, reason/state 미노출, refreshed count/list consistency는 기존 안전 경계와 일치한다. |
| 4. cross-resource cursor | cursor는 server-signed opaque value이고 malformed/known-schema mismatch는 safe 400이다. 다른 child resource/parent/filter/sort context의 cursor는 해당 endpoint에 유효하지 않다. | `API_CONTRACT.md` 1.2·1.3 | `PREAD-09`는 400 safe envelope·row/state leakage 없음으로 유지한다. 구현은 cursor에 endpoint/resource context를 bind해야 한다. |
| 5. fault controls | 강제 fault는 approved test contract에 이미 Snapshot header/child/Post/Draft/idempotency/audit 전후 대상으로 요구되며 public API 입력이 아니다. DB/transient failure는 safe 503다. | `TEST_CONTRACT.md` DRAFT-09 및 TX fault 문단, `API_CONTRACT.md` 1.3 | `FAULT-01~05`는 test repository adapter 전용으로 유지한다. operation/DTO/header/response에 fault-point를 노출하지 않는다. |

## Decision required — do not approve as current semantics

| Candidate / question | Why existing contracts do not decide it | Required follow-up |
|---|---|---|
| `PREAD-10`: later-created row after cursor boundary appears on continuation | public child routes have tuple ordering and opaque cursors but no explicit membership/consistency rule for writes between pages. DEC-009 snapshots only owner Draft list; it does not specify whether a new child after a public cursor must appear immediately, be deferred, or use a new snapshot. | DEC-014 Proposed records live keyset (recommended), frozen membership, and repeatable snapshot options. TASK-010 Reviewer must co-decide it; until then TF-03 must not claim this case or a live-keyset append guarantee as PASS. |
| `PREAD-12`: “response timestamps … byte-stable” | approved response envelope contains a per-request `requestId`; no transport/response timestamp stability is contracted. Persisted immutable entity timestamps and Snapshot/hash/base IDs are the relevant stable values. | Editorial correction is required before Reviewer approval: assert persisted public fields and zero writes, while excluding `meta.requestId` and any transport timestamp. No new product decision is needed. |

## Approval boundary for Reviewer

- `PREAD-01~09`, `PREAD-11`, and `FAULT-01~05` are product/API-consistent subject to Reviewer verification and the `PREAD-12` editorial correction.
- `PREAD-10` remains a catalog gap, not an approved ID or TF-03/CI acceptance, until Reviewer decides DEC-014 Proposed with the catalog.
- DEC-014 is intentionally Proposed, not Accepted. This review changes no product/API behavior, field, endpoint, permission, coordinate rule, or retention policy before that gate.
