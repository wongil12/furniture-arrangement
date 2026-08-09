# TASK-002 디자인 문서 해결 추적

- Task: `TASK-20260807-002-design-ux`
- Source review: `../REVIEW.md` (2026-08-07, Changes requested)
- Updated: 2026-08-07
- Document status: Reviewer Major 반영 완료, 재검토 가능
- Overall task status: `agent_review` — Figma `00`~`11` 작성·검증 완료

## 해결 요약

| Finding | Designer 처리 | 변경 위치 | 남은 handoff |
|---|---|---|---|
| `UX-MAJ-01` ACTIVE Draft 객체 제거 | 해결 | `UX_SPEC.md` 5.4/5.6/11/14, `ACCESSIBILITY_SPEC.md` 3/4/5/6/7/8/9/12/13, `SCREEN_INVENTORY.md` S-03/S-04/S-25·5.2 | Frontend 구현·Reviewer 재검토; Backend complete-replacement 의미 확인 |
| 교차 `BE-MAJ-01` Draft 목록 정렬·item DTO | Planner DEC-009/Backend 계약과 동기화 완료 | `UX_SPEC.md` 5.1/14, `SCREEN_INVENTORY.md` 5.3, DEC-009 | 내 Draft는 `(updatedAt DESC,id DESC)` snapshot cursor·discriminated DTO로 통일. 공개·일반 목록의 createdAt 기준은 유지하며 Reviewer 재검토 대상 |
| 교차 `BE-MAJ-03` withdraw `OTHER` note | Designer 입력·payload·오류·privacy 계약 해결 | `UX_SPEC.md` 10.2/14, `ACCESSIBILITY_SPEC.md` A11Y-06, `SCREEN_INVENTORY.md` 6 | Backend가 request/fact/audit·validation·redaction·시험을 반영해야 통합 해결 |

## UX-MAJ-01 수용 경로

1. ACTIVE Draft의 가구·문·창 행과 Inspector에 대상명이 포함된 별도 삭제 button을 제공한다. Proposal/PUBLISHED/Public 표면은 삭제 불가다.
2. 포인터·터치·키보드/낭독기가 같은 확인 dialog를 사용한다. 터치 target은 44×44 CSS px 이상이고 swipe/long-press/Delete key에 의존하지 않는다.
3. 확인 뒤 complete-replacement document 배열에서 ID를 빼고 dirty로 전환한다. 10초 1회 실행 취소는 같은 ID·필드·좌표를 복원하며 저장 성공 뒤 P0 서버 복원은 없다.
4. 선택 객체 삭제 뒤 초점은 다음 행 → 이전 행 → focusable 목록 heading으로 이동한다. 취소는 원래 trigger로 복귀하고, 삭제 뒤 제거된 trigger로 복귀하지 않는다.
5. 목록·Canvas·Inspector·issue summary·가구 수·`publishable`을 한 state update로 맞추고 전체 geometry를 재검증한다.
6. 저장 실패와 409는 삭제된 로컬 document 및 다른 입력을 보존한다. 사용자가 손실을 재확인하고 최신본을 다시 열 때만 로컬 변경을 버린다.

## 교차 계약 상세

### Draft 목록

- 내 Draft 정렬/cursor tuple은 `(updatedAt DESC,id DESC)`다. cursor는 owner/filter에 묶인 서버 list snapshot이며, 중간 저장으로 cursor chain의 ID가 중복·누락되지 않는다. 새로고침은 최근 수정 작업을 반영한 새 snapshot이다. 공개·일반 목록의 createdAt 기준은 바꾸지 않는다.
- `ACTIVE_DRAFT`는 room summary, furniture count, updated time와 편집 링크를 제공한다.
- `PUBLISHED_DRAFT`는 Post title, published time, Post link를 제공한다.
- 목록 page 하나로 카드를 렌더하며 item별 Draft/Post N+1 조회에 의존하지 않는다.

### Withdraw OTHER

- `기타 사유`는 trim 뒤 1~500 Unicode code points의 plain text이고 `OTHER`에서만 필수다.
- 요청 필드명은 `note`; 다른 reason에서는 생략한다.
- 실패 시 reason/note를 보존한다. note는 public UI·성공 응답·클라이언트 로그/analytics에 노출하지 않는다.

## 검증과 승인 경계

- `REVIEW.md`는 수정하지 않았다.
- 기존 fileKey `rNQLR1o4WMeVZTvb95zbTk`의 `MVP UX · TASK-002` 페이지에 `00`~`11` 프레임을 작성했다. 각 프레임과 전체 페이지를 스크린샷으로 검토했고 frame 12/missing 0/test node 0/text 60/Noto Sans KR 구조 QA를 통과했다.
- 최소 읽기와 테스트 프레임 생성·조회·삭제로 연결 회복을 먼저 검증했다. 재개 구간에는 장기 대기가 없었다. 접근성 프레임 첫 호출은 pluginData 호환 오류로 노드 생성 전에 중단됐고 sharedPluginData로 재실행해 성공했다.
- Gmail 발송, 사용자 승인 판정, `docs/` 승격을 수행하지 않았다.
- Figma frame ID와 저장소 상태를 동기화해 TASK/INDEX/STATUS를 `agent_review`로 전환했다. Reviewer 통과와 사용자 Gmail 승인 전에는 `approved`/`done`으로 전환하지 않는다.
