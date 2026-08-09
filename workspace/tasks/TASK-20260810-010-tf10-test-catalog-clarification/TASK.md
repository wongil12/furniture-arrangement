# TASK-20260810-010: TF-10 Approved test catalog clarification

- Status: done
- Owner: Backend Developer
- Contributors: Planner
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260807-007, TASK-20260809-009
- Blocks: TASK-20260810-011 acceptance
- Files owned by this task: this task folder only

## Goal

`TEST_CONTRACT.md`에 정의되지 않은 `PUB-*`/`TX-*` 참조를 실제 입력·기대 결과·FR/NFR mapping을 가진 승인 후보 catalog로 정리한다. 구현 태스크가 미정 ID를 완료 증거나 CI gate 이름으로 사용하지 않게 한다.

## Scope

### Included

- TASK-007의 `TF10_CATALOG_GAP.md`를 기준으로 public-list/time-order와 transaction-fault 누락 case 후보를 task artifact에 작성
- Backend 초안 → Planner 요구사항 정합성 확인 → Reviewer 승인 순서와 TF-03 수용 기준 반영 경계를 기록

### Excluded

- `docs/api/TEST_CONTRACT.md` 또는 승인 `docs/` 변경
- API/product/manifest/lockfile/CI/Figma 변경
- 미정 `PUB-*`/`TX-*` ID를 실제 CI 또는 완료 증거로 주장

## Inputs and decisions

- `docs/architecture/IMPLEMENTATION_TASK_MAP.md` TF-10 및 추적표
- TASK-007 `artifacts/TF10_CATALOG_GAP.md`와 Reviewer final handoff
- DEC-012 Reviewer 단일 최종 승인 게이트, DEC-014 Accepted live-keyset public child cursor membership

## Deliverables

- `artifacts/CATALOG_PROPOSAL.md`: exact test ID, input, expected result, FR/NFR mapping, 소유자 초안
- Planner/Reviewer가 소비할 catalog approval handoff

## Acceptance criteria

- [x] 모든 새 ID가 실제 case, 입력, 기대 결과, FR/NFR mapping과 중복 검사를 가진다.
- [x] `PUB-*`/`TX-*` placeholder를 그대로 승인 ID·CI 이름·TF-03 PASS로 사용하지 않는다.
- [x] Planner가 제품 요구사항 정합성을 확인하고 `PREAD-10` continuation semantics를 별도 결정 필요 항목으로, `PREAD-12` timestamp 표현을 editorial correction 항목으로 분리했다.
- [x] Reviewer가 Blocker/Major 0으로 catalog의 승인 subset과 보류 gap 범위를 승인한다.
- [x] 승인 전 `docs/`와 제품 구현 파일을 변경하지 않는다.

## Verification

`CATALOG_CHECK_OK count=17 unique=17 overlap=0 placeholder=0 mapped=17`. `PREAD-01~12`와 `FAULT-01~05`의 table row만 추출해 candidate uniqueness, 승인 `TEST_CONTRACT.md` exact-ID intersection, placeholder prefix, FR/NFR mapping을 기계적으로 검사했다.

## Risks and open questions

- 새 catalog가 API field/status/권한/좌표 계약을 바꾸면 구현 전에 Planner가 별도 DEC를 제안한다.
- 문서 승격은 Reviewer 승인 뒤 별도 문서 소유 handoff에서만 수행하며, 이 계획 태스크에서는 하지 않는다.
- Planner consistency 완료: current route scope/cursor ordering/immediate visibility/cross-resource 400/test-only fault boundary는 확인했다. `PREAD-10` later-append membership은 DEC-014 Accepted live keyset을 따른다. `PREAD-12`는 persisted entity timestamps와 immutable Snapshot/layout payload·hash/base IDs만 byte-stable로 한정하고 `meta.requestId`·동적 transport timestamp를 제외하도록 교정했다.

## Next action

Reviewer 최종 승인 완료(Blocker 0 / Major 0, `TF10-MAJ-01` resolved). TASK-011은 `PREAD-01~12`, `FAULT-01~05`, DEC-014 live keyset과 semantic overlap disposition을 입력으로 착수한다. 승인 `docs/` 동기화는 별도 authorized docs handoff에서 수행한다.
