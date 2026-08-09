# Reviewer report

- Reviewer: Reviewer
- Reviewed at: 2026-08-10
- Verdict: Approved
- Finding count: Blocker 0 / Major 0 open, 1 resolved / Minor 0 / Suggestion 0

## Findings

| Severity | Finding | Evidence | Owner | Resolution |
|---|---|---|---|---|
| Major | `TF10-MAJ-01` — Planner가 승인 전 필수로 지정한 `PREAD-12` timestamp editorial correction이 catalog에 반영되지 않았다. | 교정된 PREAD-12는 zero domain/audit/event/idempotency write를 유지하고 byte-stability를 persisted entity timestamps, immutable Snapshot/layout payload와 hash, Proposal base IDs로 한정한다. per-request `meta.requestId`와 모든 동적 transport/response timestamp를 명시적으로 제외해 Planner 경계와 일치한다. | Backend Developer, Planner | Resolved — 2026-08-10 recheck |

## Verification performed

- `PREAD-01~12`, `FAULT-01~05` table row를 독립 파싱했다: count 17, unique 17, approved `TEST_CONTRACT.md` exact-ID overlap 0, `PUB-*`/`TX-*` placeholder 0, FR/NFR mapping 누락 0, 연속 ID 누락 0.
- 승인 API/Test/Domain 계약과 대조해 public route scope, `(createdAt ASC,id ASC)` order, receptionStatus filter, effective-public 즉시 숨김, cross-parent/resource/filter cursor safe 400, test-only fault injection/503/rollback 경계를 확인했다.
- AUTH/SAFE/PROP/CMP는 권한·visibility·proposal/comparison 의미를 계속 소유하고, PREAD는 collection/time behavior만 소유한다. `DRAFT-09`는 umbrella PASS이며 모든 FAULT variant가 통과해야 한다는 disposition으로 이중 PASS를 방지한다.
- DEC-014 옵션을 DEC-009 및 public 404/즉시 hide 계약과 비교했다. owner Draft frozen membership은 private re-entry 정렬의 명시적 예외다. public child list에는 live keyset이 추가 storage 없이 즉시 hide와 chronological continuation을 함께 만족하므로 옵션 A를 Accepted로 판정했다.
- `PREAD-12` 외 후보는 현 승인 계약과 모순되는 Blocker/Major를 발견하지 않았다. 다만 TASK-010 전체 승인 전에는 어느 후보도 승인 ID나 TASK-011 PASS 증거로 사용하지 않는다.
- Remediation 재검토에서 PREAD-12의 request/input과 expected result 양쪽을 확인했다. 읽기 대상은 고정 fixture의 public projections이며 안정성 비교 대상과 제외 대상이 한 문장 안에서 분리돼 API에 새 timestamp field나 안정성 계약을 추가하지 않는다.
- correction 뒤에도 candidate count 17, unique 17, approved exact-ID overlap 0, placeholder prefix 0, FR/NFR mapping 17이 유지된다.

## Residual risks

- live keyset은 cursor 뒤 tuple로 나중에 생성된 row가 보일 수 있으며 전체 chain의 frozen membership을 제공하지 않는다. 이는 DEC-014의 의도된 P0 semantics이고 UI refresh는 현재 목록을 다시 읽어야 한다.
- fault point는 test repository adapter 내부에만 존재해야 한다. DTO/header/operation/response 또는 production runtime discovery surface에 노출되면 별도 보안 Major다.
- 승인 `docs/api/TEST_CONTRACT.md` 동기화는 TASK-010 승인 뒤 별도 authorized docs handoff에서 수행한다.

## Approval checklist

- [x] Blocker 없음
- [x] Major 없음
- [x] 수용 기준 충족
- [x] 잔여 위험과 승인 범위 명시

DEC-014 live keyset 결정과 `PREAD-01~12`, `FAULT-01~05` catalog를 승인한다. TASK-010은 `done`이며 TASK-011은 이 exact catalog와 overlap disposition을 수용하는 범위에서 착수할 수 있다.
