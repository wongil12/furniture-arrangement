# Reviewer report

- Reviewer: Reviewer
- Reviewed at: 2026-08-07 (user change re-review)
- Verdict: **Ready for user re-approval**
- Current user-change finding count: Blocker 0 / Major 0 / Minor 4 / Suggestion 2
- Scope: 사용자 수정 요청 세 질문, DCR-MAJ-01~06/BCR-MAJ-01~05 해결, 기존 안전·권한·접근성 회귀

## Verdict rationale

이전 Reviewer Major 네 건은 공유 Proposed 결정, 제품 흐름, P0 요구사항과 E2E 게이트에 반영되어 당시 검토를 통과했다. 이후 사용자가 비직사각형 직접 그리기, 3D 가능성, 커뮤니케이션 구조 적합성에 대해 수정 요청했고, 최신 DEC-008과 변경 산출물이 새 검토 기준선이 됐다.

세 질문에는 직접적이고 균형 잡힌 답이 있다. 최신 반영분은 R3-A의 canonical wall mapping, 방향 반전 offset 공식, 닫힌 ring의 직접 길이 수정 금지와 명시적 reopen/reclose 정책, 동등성·anchor 불변을 검증하는 R3-FX-01을 함께 고정해 UC-MAJ-01과 연결된 DCR-MAJ-01/BCR-MAJ-04를 해결했다. 새 Blocker/Major 회귀도 발견되지 않아 현재 verdict는 **Ready for user re-approval**이며 아래 `User change re-review`가 최신 판정을 지배한다.

## Previous Major resolution

### R-MAJ-01 — 공유 결정과 OQ 상태 혼재: Resolved

- 검증 근거: `workspace/shared/DECISIONS.md`에 DEC-003(좌표·기하), DEC-004(Draft/공개 수명주기), DEC-005(인증 주체·오류), DEC-006(멱등·revision), DEC-007(공개 안전·남용 대응)이 모두 `Proposed`로 기록됐다. DEC-002도 Proposal 내용 불변과 안전 회수 관계를 포함한다.
- 정합성 확인: `TASK.md`, `PRODUCT_BRIEF.md`, `REQUIREMENTS.md`, `ROADMAP.md`가 이를 “Proposed 공유 기준선”으로 부르고, OQ-01~05는 표시·운영·P1 정책 같은 세부 검토만 남긴다.
- 기대 동작 충족: 사용자 승인 전 Proposed 상태를 유지하면서 DEC↔FR/NFR 및 후속 소유자 연결이 추적 가능하다.

### R-MAJ-02 — Draft 공개 후 상태·Post 유일성 누락: Resolved

- 검증 근거: DEC-004/006, PRODUCT_BRIEF의 Draft 정의·수명주기, USER_FLOWS F1, FR-02/06/12와 데이터/API 최소선이 `ACTIVE → PUBLISHED` terminal 전이, `publishedPostId`, Draft→Post 유일성을 동일하게 규정한다.
- 재공개 결과: PUBLISHED Draft에 다른 `Idempotency-Key`로 공개해도 새 Snapshot/Post를 만들지 않고 기존 Post의 `200 ALREADY_PUBLISHED`를 반환한다.
- 검증 게이트: ROADMAP E2E-01과 Backend 완료 조건이 DB 유일 제약, 조건부 갱신 및 경쟁 시험까지 연결한다.

### R-MAJ-03 — F4 화면 낭독기 비교 경로 부재: Resolved

- 검증 근거: USER_FLOWS F4와 FR-11/13은 가구 이름, 변경 종류, 원본 x/y/rotation, 제안 x/y/rotation, unchanged 요약을 Canvas 독립적인 접근 가능 표/목록으로 제공한다.
- 완료 경로: 키보드·화면 낭독기로 표 진입, 행별 값 판독, Post/Proposal 상세 복귀가 정의됐다.
- 검증 게이트: ROADMAP E2E-07 및 Designer/Frontend 완료 조건에 F4 비시각 비교가 포함됐다.

### R-MAJ-04 — 공개 콘텐츠 회수·신고·운영 안전장치 부재: Resolved

- 검증 근거: DEC-004/007은 내용 불변과 안전 목적 가시성 회수를 구분하고, 공개 전 고지, 작성자 withdraw, 신고/공개중단 요청, 운영자 takedown, audit, parent→child 공개 차단, rate limit·봇 방어를 P0 Proposed 기준선으로 둔다.
- 요구사항 추적: PRODUCT_BRIEF P0 범위, FR-07/10/15, NFR-06과 데이터/API 최소선이 안전 회수 뒤 404, 감사 기록 및 429를 요구한다.
- 검증 게이트: ROADMAP E2E-09와 Backend 안전 계약/시험 완료 조건에 공개 확인, 권한, 연쇄 차단, audit, 남용 제한이 포함됐다. OQ-05에는 운영자 권한 부여·SLA·보존·통지 상세만 남는다.

## Previous re-review Blocker

없음.

## Previous re-review Major

없음.

## Previous re-review Minor findings

### R-MIN-05 — 협업 리뷰 해결 문서에 신고/차단을 P1로 둔 이전 문장이 남아 있다

- 근거: `REVIEW_RESOLUTION.md`의 “Minor·제안 반영 범위”는 신고/차단이 P1(FR-16/OQ-05)이라고 쓰지만, 같은 문서의 Reviewer Major 해결 표와 최신 DEC-007·FR-15·NFR-06은 신고/회수를 P0로 올렸다.
- 재현 절차: `REVIEW_RESOLUTION.md` 23행과 36행을 비교하면 같은 산출물 안에서 우선순위가 다르다.
- 기대 동작: 이전 협업 리뷰 시점의 설명임을 명시하거나 최신 P0 안전 회수와 P1 일반 편집/복원을 구분해 문구를 갱신한다.
- 담당 역할: Planner

### R-MIN-06 — 댓글·Proposal의 공개 확인과 작성자 withdraw 결과가 F2/F3에서 충분히 분리되지 않았다

- 근거: DEC-007과 FR-15는 Post/Proposal/Comment 각각 공개 전 고지를 확인하도록 요구한다. F1은 확인 단계를 명시하지만 F2/F3 정상 흐름에는 해당 단계가 없다. F2의 “신고/공개 중단 요청” 상태는 신고 접수와 즉시 404가 되어야 하는 작성자 withdraw를 같은 접수 결과로 표현한다.
- 재현 절차: 댓글 또는 Proposal 제출 전 확인을 하지 않았을 때 제출 차단 UI를 찾고, 작성자 withdraw 성공과 제3자 신고 접수의 서로 다른 결과를 흐름에서 정한다.
- 기대 동작: F2/F3에 공개 고지 확인 및 미확인 오류를 추가하고, 작성자 withdraw의 즉시 숨김·목적지와 제3자 신고의 접수 상태를 별도 행으로 정의한다.
- 담당 역할: Planner, Designer

### R-MIN-07 — Post 회수 뒤 불변 Snapshot의 직접 공개 접근 차단이 명시적이지 않다

- 근거: PRODUCT_BRIEF 권한 표와 FR-07은 Public Post/Snapshot을 함께 공개 읽기 대상으로 둔다. Post withdraw/takedown 시 Post와 자식 Comment/Proposal의 404는 명확하지만, `layoutSnapshotId`를 이용한 독립 Snapshot 조회가 존재할 수 있는지와 그 접근 결과는 별도로 쓰이지 않았다.
- 재현 절차: 공개 Post에서 얻은 `layoutSnapshotId`로 Post 회수 전후 Snapshot 직접 조회를 시도하는 API 계약을 설계한다.
- 기대 동작: P0에 독립 Snapshot 공개 endpoint를 두지 않거나, 모든 Snapshot 읽기를 부모 Post의 현재 public 상태로 권한 검사해 회수 뒤 404로 만든다고 후속 Backend 계약에 명시한다.
- 담당 역할: Planner, Backend Developer

### R-MIN-08 — 익명 신고의 “해시된 IP”는 가명처리·보존 안전 기준이 부족하다

- 근거: DEC-007/NFR-06은 해시 IP 기준 일일 한도를 요구하지만 단순 IP 해시는 주소 공간이 작아 역추적될 수 있다. 원본 IP 로그 여부, trusted proxy 처리, 키 회전과 TTL도 정해지지 않았다.
- 재현 절차: IPv4 값을 일반 해시로 저장하고 사전 계산으로 원 IP를 복원하거나, 위조된 전달 헤더로 rate limit 우회를 시도한다.
- 기대 동작: 신뢰 프록시에서 얻은 주소를 회전 키 기반 HMAC 등으로 가명처리하고, raw IP 비저장·짧은 TTL·키 회전·프록시 신뢰 경계를 Backend 보안 계약과 테스트에 포함한다.
- 담당 역할: Backend Developer

### R-MIN-09 — P0 사용자 체감 성능 기준은 여전히 없다

- 근거: 목록은 페이지 크기 20과 추가 로딩으로 제한돼 이전 무제한 목록 위험은 줄었다. 그러나 가구 20개·구조 8개의 편집 피드백 200 ms 기준은 NFR-05 P1이고, P0에는 최초 Post 표시·저장/공개·비교 응답의 측정 가능한 기준이 없다.
- 재현 절차: 최대 P0 fixture와 20개 댓글/Proposal 페이지에서 편집·공개·비교 성능을 검수해도 출시 합격선을 정할 수 없다.
- 기대 동작: 후속 구현 태스크에서 최소 편집 피드백 및 주요 API/화면 표시의 P0 성능 예산과 측정 환경을 확정한다.
- 담당 역할: Planner, Frontend Developer, Backend Developer

## Previous re-review Suggestions

### R-SUG-01 — 접근성 준수 목표와 지원 환경을 후속 UX 태스크에 고정한다

- 근거: 개별 접근성 요구는 구체적이지만 목표 WCAG 수준과 대표 브라우저·화면 낭독기 조합은 아직 없다.
- 기대 동작: 예를 들어 WCAG 2.2 AA와 대표 키보드/낭독기·모바일 조합을 지원 기준으로 정하고 증거 형식을 로드맵에 연결한다.
- 담당 역할: Designer, Frontend Developer, Reviewer

### R-SUG-02 — camera 동작 경계값을 Designer 명세 완료 조건으로 남긴다

- 근거: fit-to-room, reset, 비교 동기화는 정해졌지만 최소/최대 zoom, pan 허용 조건, 선택 가구 focus 시 camera 조정 범위는 아직 없다.
- 기대 동작: 저장 도메인과 분리된 UI 계약으로 zoom/pan 범위와 복구 동작을 정의하고 compact/wide 회귀 시나리오에 포함한다.
- 담당 역할: Designer, Frontend Developer

## Previous Minor disposition

- R-MIN-01: **Resolved.** USER_FLOWS 공통 표가 비로그인 Draft GET 404와 보호된 쓰기 401을 분리했다. PUBLISHED Draft 재공개 결과는 F1과 FR-06/12가 별도로 고정한다.
- R-MIN-02: **Partially resolved.** 페이지 크기 20·불투명 cursor·추가 로딩은 반영됐다. P0 성능 예산은 R-MIN-09로 남긴다.
- R-MIN-03: **Resolved for this task.** ROADMAP은 성공 지표를 비차단 가설로 명시하고 분석 계약을 별도 후속 태스크로 분리했다.
- R-MIN-04: **Resolved.** 서버 제한은 code point로 선택했고 UI는 같은 값을 접근 가능한 텍스트로 표시하며 grapheme 보조 표시만 Designer 검토로 남겼다.

## Previous verification performed

- 최신 `workspace/shared/DECISIONS.md`, 태스크 `TASK.md`, `HANDOFFS.md`, `PRODUCT_BRIEF.md`, `USER_FLOWS.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `REVIEW_RESOLUTION.md`를 다시 읽었다.
- R-MAJ-01~04 각각의 DEC→FR/NFR→flow→E2E 연결과 OQ 잔여 범위를 대조했다.
- `STATUS.md`와 `workspace/tasks/INDEX.md`의 `agent_review`/Reviewer 재검토 대기 상태가 태스크와 일치함을 확인했다.
- 문서 태스크이므로 제품 코드 테스트는 실행하지 않았다. 현재 작업 디렉터리에 `.git` 메타데이터가 없어 VCS diff 대신 이전 리뷰와 최신 파일 본문을 직접 대조했다.
- Figma 생성·수정, Gmail 발송·회신 판정, `docs/` 승격, 태스크 상태 전환은 수행하지 않았다.

## Previous residual risks

- DEC-002~007은 사용자 승인 전 `Proposed`이며, 승인 뒤 후속 단일 소유 계약에서만 구현 세부를 확정해야 한다.
- 운영자 권한 부여, 신고 SLA·보존·통지, 인증 공급자·세션 수명은 후속 보안/운영 계약과 공개 베타 전 검증이 필요하다.
- 실제 구현 증거가 없는 기획 태스크이므로 E2E-01~09 및 NFR-02/03/06은 구현 이후 Reviewer가 다시 독립 검토해야 한다.

## Previous user approval readiness (superseded)

- [x] Blocker 없음
- [x] Major 없음
- [x] 이 기획 태스크의 수용 기준 충족
- [ ] `APPROVAL_EMAIL.md`에 승인 범위, DEC-002~007 Proposed 기준선, Minor와 OQ-05 운영 위험 명시

이 판정은 이후 사용자 `changes_requested` 회신으로 대체됐다. 최신 판정은 아래 `User change re-review`를 따른다.

## User change re-review

### 사용자 세 질문에 대한 답변 품질

| 질문 | 판정 | 근거 |
|---|---|---|
| 비직사각형 구조를 직접 그릴 수 있는가 | **직접적이고 균형 잡힘** | `USER_CHANGE_RESPONSE.md`는 기술적으로 가능하다고 답하면서 Core MVP에 CAD형 자유 그리기를 넣지 않고 R3-A의 단일 폐합 직교 다각형 벽 순차 작성기로 단계화한다. 자기 교차·오목 충돌·문창 anchor·입력 접근성 비용과 Shape spike 승격 조건도 함께 설명한다. |
| 3D를 지원할 수 있는가 | **직접적이고 균형 잡힘** | 2D Snapshot을 바닥 평면으로 재사용할 수 있음을 설명하고, R4-A 읽기 전용 높이 단순화 프리뷰와 R4-B/C 실제 높이·자산·편집을 분리한다. 가치·오해·성능 중단 기준과 2D 폴백이 있어 가능성과 한계를 함께 제시한다. |
| Post + Comment + Proposal이 적합한가 | **직접적이고 균형 잡힘** | 배치 근거와 대안을 보존하는 비실시간 상담에는 적합하다고 판단하되 flat 구조의 수신·결정·전달 한계를 인정한다. P0 Feedback 결정 기록과 P1 답글·앵커·알림, P2 실시간 협업을 분리하며 P0이 전달 완료를 보장하지 않는다고 명시한다. |

### DCR/BCR Major 해결 판정

| Finding | 판정 | 검증 근거 |
|---|---|---|
| DCR-MAJ-01 | Resolved | 벽 목록 기준 입력·상태기계·명시 폐합에 더해, 모든 폐합/구조/가구 상태의 `방 다시 열기 → drawing_open_chain`, recorded closing wall 제거, 이후 꼭짓점 재계산, 재폐합 전체 검증이 DEC-008, FR-21/R3-A 계약과 USER_FLOWS 행동표에 일치한다. |
| DCR-MAJ-02 | Resolved | 신규 invalid segment는 미반영, 폐합 뒤 invalid/dangling/방 밖 가구는 Draft 보존·공개 차단, 문창가구 자동 이동·삭제 금지가 DEC-008, USER_FLOWS R3-A, REQUIREMENTS R3-A 3~6에 반영됐다. |
| DCR-MAJ-03 | Resolved | R4-A 범위가 방 shell과 모든 가구 footprint 기본 높이 prism, 단일 Snapshot 읽기 전용 프리뷰로 통일됐고 실제 height/형상/opening/3D 비교는 R4-B 이후다. |
| DCR-MAJ-04 | Resolved | 상대 위치·회전·오목 코너 이해 가설, 80% 성공, 완료 시간·높이 오해, p75 3초/30fps/context-loss 중단 기준, 2D 폴백과 접근성 상태가 있다. |
| DCR-MAJ-05 | Resolved | `adopted`를 `planned`로 바꾸고 `declined`를 추가했으며 네 상태 재설정, 동일 상태 no-op, planned 무제한, 자동 적용/실제 완료 아님을 고정했다. |
| DCR-MAJ-06 | Resolved | P0은 결정 기록·안정 URL 재확인만 제공하고 전달 완료는 주장하지 않는다. 알림·답글은 P1이며 지표도 응답/결정 ‘기록’으로 한정됐다. |
| BCR-MAJ-01 | Resolved | Feedback을 콘텐츠와 독립한 가변 수신 메타데이터로 두고 상태·권한·no-op·effective public 조건을 닫았다. |
| BCR-MAJ-02 | Resolved with Minor trace gap | DEC-008은 Feedback header 원자 생성, desired-state PUT, statusRevision, Idempotency-Key, append-only event와 경쟁 결과를 정의하고 E2E-11이 검증한다. FR-12 추적 누락은 UC-MIN-01로 남긴다. |
| BCR-MAJ-03 | Resolved | `snapshotSchemaVersion`, tagged geometry, version decoder/canonical adapter, unsupported version 관측, versioned preview profile과 R4-A 가구 prism 범위가 일치한다. |
| BCR-MAJ-04 | Resolved | 폐합 응답의 `{draftWallId, canonicalEdgeIndex, canonicalDirection}`, 동일 값 `snapshotWallId`, index/hash 기반 ID 재생성 금지, 반전 offset 공식과 원자적 재검증이 정의됐다. R3-FX-01과 R3-A 계약 7이 CW/CCW·시작점 변경 동등성과 publish→Proposal→Comparison 불변을 검증한다. |
| BCR-MAJ-05 | Resolved | reception, own visibility, inherited effective visibility를 독립 축으로 두고 parent 회수가 child own 상태를 덮어쓰지 않으며 withdraw/takedown 경쟁 audit과 멱등 no-op을 규정한다. |

### Blocker

없음.

### Major

없음.

### Resolved Major follow-up

#### UC-MAJ-01 — R3-A canonicalization과 reopen 편집의 문·창 anchor 보존: Resolved

- 근거:
  - `DECISIONS.md` DEC-008과 REQUIREMENTS R3-A 계약 2~3은 폐합 응답의 `{draftWallId, canonicalEdgeIndex, canonicalDirection}`을 정하고, `canonicalEdgeIndex`를 표시 순서로만 사용하며 불변 `draftWallId`를 같은 값의 `snapshotWallId`로 복사한다. index/좌표 hash 기반 wall ID 재생성은 금지된다.
  - 방향이 반전된 edge의 기존 구조 요소는 같은 원자 연산에서 `newOffsetMm = wallLengthMm - oldOffsetMm - widthMm`으로 변환하고 범위·keep-clear를 재검증한다. 실패하면 자동 이동·삭제 없이 `closed_invalid`로 보존한다.
  - DEC-008, FR-21, REQUIREMENTS R3-A 계약 4와 USER_FLOWS R3-A 행동표는 닫힌 ring 직접 길이 수정을 금지한다. `방 다시 열기`는 recorded closing wall을 제거하고 `drawing_open_chain`으로 재구성하며 남은 wall ID·문창·가구 레코드를 보존한다. 길이 수정은 이후 꼭짓점을 재계산하고, 재폐합은 mapping·offset/keep-clear·전체 가구 polygon을 다시 검사한다.
  - ROADMAP `R3-FX-01`은 같은 6벽 L자 ring의 CW/CCW·다른 시작점, 문/창, reopen/수정/reclose, 공개·Proposal·Comparison까지 같은 canonical geometry/hash·anchor checksum과 wall ID/구조 위치 불변을 합격 조건으로 둔다.
- 재현 절차: 같은 6벽 L자 방을 CW/CCW 및 다른 시작점으로 입력하고, 동일한 문/창을 canonical 방향 기준 위치에 둔 뒤 reopen→길이 수정→reclose→공개→Proposal→Comparison 순서로 R3-FX-01을 수행한다.
- 기대 동작: 동형 입력의 canonical geometry/hash와 `canonicalEdgeIndex + canonical 방향 기준 offsetMm + widthMm` checksum이 같고, 각 Snapshot 내부의 wall ID mapping과 공개 이후 구조 위치가 유지된다. 반전 edge는 공식대로 offset이 바뀌며 dangling/범위 밖/방 밖 결과는 자동 보정 없이 `closed_invalid`가 된다.
- 담당 역할: Planner 문서 조치 완료. 후속 구현·fixture 소유자는 Backend Developer, Frontend Developer, Designer이며 Reviewer가 승격 시 재검증한다.

### Minor

#### UC-MIN-01 — Feedback 상태 명령의 멱등 계약이 FR-12/API 최소선에 완전히 추적되지 않는다

- 근거: DEC-008과 E2E-11은 상태 PUT의 Idempotency-Key를 명시하지만 FR-12는 Draft·댓글/Proposal 생성만 열거하고 FR-20에도 Idempotency-Key가 없다. API 최소선 9는 header/event를, 10은 visibility 명령을 다루며 상태 명령 자체의 request key 의미가 빠졌다.
- 재현 절차: Backend가 REQUIREMENTS의 FR-12/20과 API 최소선만으로 Feedback 상태 endpoint의 재시도 계약을 작성한다.
- 기대 동작: FR-12 또는 FR-20과 API 최소선에 desired-state PUT, `(principal, operation, key)`, 같은 키 재응답/event ID, 다른 payload 409, 같은 상태 새 키 no-op을 직접 연결한다.
- 담당 역할: Planner, Backend Developer

#### UC-MIN-02 — 새 Feedback 상태 쓰기에 남용·감사량 제한이 없다

- 근거: NFR-06은 댓글·Proposal·신고를 제한하지만 Post 작성자가 상태를 번갈아 변경해 append-only event를 무제한 만들 수 있다. 동일 상태 no-op만으로 alternating state 남용은 막지 못한다.
- 재현 절차: 같은 Feedback을 `open ↔ acknowledged`로 새 키와 최신 revision을 사용해 반복 변경한다.
- 기대 동작: 합리적인 per-principal/Feedback rate limit 또는 audit 보존·경보 기준을 후속 Backend 계약에 두고 429/관측 시험을 추가한다.
- 담당 역할: Backend Developer, Planner

#### UC-MIN-03 — NFR-06의 익명 신고 기준이 최신 DEC-007 가명처리 안전선보다 약하다

- 근거: DEC-007은 trusted proxy, raw IP 비영구 저장, 회전 비밀키 HMAC과 24시간 이하 TTL을 추가했지만 NFR-06은 여전히 일반적인 “해시 IP”만 요구한다.
- 재현 절차: REQUIREMENTS만 구현 입력으로 사용해 평문 IP의 단순 hash와 장기 보관을 선택한다.
- 기대 동작: NFR-06 또는 Backend 완료 조건이 DEC-007의 HMAC/TTL/proxy 경계를 직접 참조하도록 동기화한다.
- 담당 역할: Planner, Backend Developer

#### UC-MIN-04 — P0 사용자 체감 성능 예산은 여전히 없다

- 근거: R4-A에는 구체적 성능 중단 기준이 생겼지만 Core P0의 편집 피드백 200 ms는 여전히 NFR-05 P1이며 최초 Post 표시·저장/공개·비교 응답의 합격선이 없다.
- 재현 절차: 최대 P0 fixture와 20개 목록 페이지에서 Core 편집·공개·비교 성능을 검수한다.
- 기대 동작: 구현 태스크에서 Core P0 편집 및 주요 화면/API의 성능 예산과 측정 환경을 확정한다.
- 담당 역할: Planner, Frontend Developer, Backend Developer

### Suggestions

#### UC-SUG-01 — R3-A spike에서 같은 모양의 입력 동등성 속성 검사를 먼저 수행한다

벽 시작점·winding·입력 방식이 다른 동일 도형이 geometry, wall mapping, 문창 anchor, 충돌 결과에서 같은 checksum을 내는 property/golden fixture를 우선 만들면 UI 상세 설계 전에 계약 오류를 찾기 쉽다.

#### UC-SUG-02 — Feedback 알림 P1 승격은 ‘기록률’과 실제 재방문 조사로 결정한다

P0의 응답/결정률은 전달 지표가 아니므로 Feedback 작성자의 자발적 재확인률과 정성 조사 없이 알림 방식부터 확정하지 않는다.

### Regression verification

- R3-A 정합성: canonical wall mapping은 안정 ID와 표시 index를 분리하고, 방향 반전 offset 변환과 reopen/reclose 전체 재검증이 DEC-008→FR-21/R3-A 계약→USER_FLOWS→R3-FX-01로 추적된다. 삭제 anchor·범위 밖 구조·방 밖 가구는 자동 보정 없이 `closed_invalid`로 보존된다.
- 안전: F2/F3 공개 고지, 작성자 withdraw와 제3자 신고 분리, 독립 Snapshot 공개 endpoint 금지, DEC-007의 HMAC/TTL/proxy 기준이 유지 또는 보강됐다.
- 권한·정합성: Feedback은 Post 작성자만 변경하고 비작성자는 403, 비로그인은 401, effective non-public은 404다. status revision/transaction/audit와 visibility 독립 축은 기존 불변 콘텐츠·부모 회수 규칙을 깨지 않는다.
- 접근성: F4 비시각 비교는 유지됐다. F5는 텍스트 badge·공개 변경 시각·live region·409 복구를, R3-A는 벽 목록 대체 조작면을, R4-A는 keyboard camera·reduced motion·2D 값 표와 폴백을 요구한다.
- 범위: Core MVP는 직사각형 2D로 유지되고 R3-A는 P1, R4-A는 P2/후속 승격 게이트다. 미완성 R3/R4 제어를 Core MVP에 노출하지 않는다.
- 문서 검증만 수행했으며 제품 코드/DB/Figma 테스트는 대상이 아니다. Gmail 발송·회신 판정, `docs/` 승격, 태스크 상태 전환은 수행하지 않았다.

### User re-approval readiness

- [x] 세 질문에 직접적이고 균형 잡힌 답변 있음
- [x] DCR-MAJ-01~06 해결
- [x] BCR-MAJ-01~05 해결
- [x] 기존 안전·권한·접근성 요구사항의 P0 회귀 없음
- [x] Blocker 없음
- [x] Major 없음

UC-MAJ-01은 해결됐고 새 Blocker/Major 회귀는 발견되지 않았다. verdict는 **Ready for user re-approval**이다. 이는 Reviewer 문서 검토 통과이며 최종 승인이 아니다. 같은 Gmail 승인 스레드의 사용자 명시 회신이 별도 최종 게이트이고, 이번 재검토에서는 메일 발송·회신 판정·`docs/` 승격·상태 전환을 수행하지 않았다.
