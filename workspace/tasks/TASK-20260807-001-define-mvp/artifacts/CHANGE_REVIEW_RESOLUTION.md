# 사용자 변경 협업 리뷰 Major 해결 추적

- 대상 리뷰: `DESIGN_CHANGE_REVIEW.md` (DCR-MAJ-01~06), `BACKEND_CHANGE_REVIEW.md` (BCR-MAJ-01~05), `REVIEW.md` 최신 사용자 변경 재검토(UC-MAJ-01)
- 처리 원칙: Core MVP의 직사각형 2D 범위는 유지한다. R3-A/R4-A는 후속 승격 게이트로 계약을 충분히 정의하되 Core MVP 출시 조건으로 올리지 않는다. Feedback은 콘텐츠 불변·가시성과 독립한 결정 기록이며 P0 알림은 제공하지 않는다.

| Major | 해결 위치 | 채택한 기준선·근거 | 검증 |
|---|---|---|---|
| DCR-MAJ-01 | DEC-008; REQUIREMENTS FR-21·R3-A 계약; USER_FLOWS ‘R3-A 후속 흐름’; PRODUCT_BRIEF R3-A | 벽 순차 작성기를 유일 기준 입력으로 정했다. Canvas/터치는 동일 목록에 제안만 하며, 상태기계·명시 폐합·행동별 허용 상태를 고정했다. | 포인터/터치/키보드로 6벽 L자 시작·폐합·수정·저장; R3-A fixture. |
| DCR-MAJ-02 | DEC-008; REQUIREMENTS R3-A 3~6; USER_FLOWS R3-A 행동표 | 신규 invalid 입력은 목록에 추가하지 않고, 폐합 뒤 invalid/dangling은 Draft 보존·공개 차단으로 복구한다. 문/창/가구는 자동 이동·삭제하지 않는다. | 자기 교차·역행·닫힘 실패·문창/가구 경계·오목부 fixture, 오류 요약/목록/Canvas 연결. |
| DCR-MAJ-03 | DEC-008; PRODUCT_BRIEF R4-A/B; REQUIREMENTS FR-22·R4-A 계약; USER_FLOWS R4-A | R4-A는 방 shell과 모든 가구 footprint의 기본 높이 prism을 보이는 ‘입체 배치 미리보기’로 통일했다. 실제 height/형상/opening/안전·3D 동시 비교는 제외한다. | Post/Proposal 단일 Snapshot 진입, 지속 고지, 2D 폴백 및 접근성 상태. |
| DCR-MAJ-04 | DEC-008; PRODUCT_BRIEF R4-A 가치 가설; REQUIREMENTS R4-A 3~4; ROADMAP R4-A | 가치 가설을 상대 위치/회전·오목 코너 이해로 한정하고 80% 성공, 시간·높이 오해·p75 3초/30fps/context-loss 중단 기준을 추가했다. | 대표 과업 usability 시험, 성능 스파이크, reduced motion/keyboard/2D 값 표. |
| DCR-MAJ-05 | DEC-008; PRODUCT_BRIEF Feedback/제외 범위; REQUIREMENTS FR-20; USER_FLOWS F5 | 모호한 `adopted`를 `planned`로 교체하고 `declined`를 추가했다. 네 상태 간 재설정, 무제한 planned, 자동 적용/실제 반영 완료 아님을 명시했다. | 상태 전이/no-op/403/409, 상태 badge·도움말, content/snapshot 불변 E2E-10/11. |
| DCR-MAJ-06 | DEC-008; PRODUCT_BRIEF 성공 신호·커뮤니케이션; USER_FLOWS F5; USER_CHANGE_RESPONSE | P0은 결정 기록·안정 URL 재확인만 제공하고 결과 전달/루프 완결을 주장하지 않는다. 상태별 수 요약·필터는 제공하되 알림은 P1이다. | Feedback 응답/결정률은 기록만 측정; P1 알림 전 전달 지표를 사용하지 않음. |
| BCR-MAJ-01 | DEC-008; REQUIREMENTS FR-20; USER_FLOWS F5; PRODUCT_BRIEF 제외 범위 | reception status를 가변 메타데이터로 정의하고 `open/acknowledged/planned/declined`의 임의 재설정/no-op/다중 planned와 effective public 조건을 고정했다. | 전이표, 회수 404, 다중 planned와 자동 적용 없음 E2E-10. |
| BCR-MAJ-02 | DEC-008; REQUIREMENTS FR-12/20·API 최소선 9~10; ROADMAP E2E-11 | Feedback header 생성, expectedStatusRevision PUT, Idempotency-Key, append-only event, 상태와 audit의 동일 트랜잭션을 명시했다. | 동일/상이 key, stale revision, 상태↔회수 경쟁, header 누락 없음 E2E-11. |
| BCR-MAJ-03 | DEC-008; REQUIREMENTS NFR-07·R4-A 계약; PRODUCT_BRIEF R4-A/B; USER_CHANGE_RESPONSE | schemaVersion+tagged geometry+version decoder/canonical adapter와 previewProfileVersion을 정의했다. R4-A 가구 prism 포함 범위를 통일했다. | v1 fixture의 2D/비교 불변, unsupported version 관측, preview profile 캐시/2D 폴백. |
| BCR-MAJ-04 | DEC-008; REQUIREMENTS FR-21·R3-A 계약; USER_FLOWS R3-A; ROADMAP R3-A | canonical ring, wall ID 수명, 오목 가구 포함, clipped inward keep-clear, 정규형/경계 fixture를 명시했다. | FE/BE golden checksum, canonicalization property/fuzz, publish→proposal→comparison wall ID 불변. |
| BCR-MAJ-05 | DEC-004/007/008; REQUIREMENTS API 최소선 10; USER_FLOWS F5; ROADMAP E2E-09/11 | reception과 own/effective visibility를 독립 축으로 정의했다. 부모 회수는 child 상태를 바꾸지 않으며, withdraw/takedown/report의 멱등·경쟁 audit 보존을 고정했다. | 같은 actor no-op, withdraw↔takedown 경쟁, parent 회수 후 child own state 보존 E2E-09/11. |
| UC-MAJ-01 | DEC-008; USER_CHANGE_RESPONSE 1; PRODUCT_BRIEF R3-A; USER_FLOWS ‘R3-A 후속 흐름’; REQUIREMENTS FR-21·R3-A 계약 2~7; ROADMAP R3-FX-01 | 신규 벽은 불변 `draftWallId`를 받고 명시 폐합은 구조 배치 전에 clockwise canonical ring과 `draftWallId → canonicalEdgeIndex/direction → snapshotWallId`를 확정한다. 반전 edge의 기존 구조 요소는 `newOffset = wallLength - oldOffset - width`로 원자 변환한다. 닫힌 ring의 단일 길이 수정은 허용하지 않고, `방 다시 열기`가 closing wall 제거→open chain→후속 꼭짓점 재계산→재폐합/재검사의 유일 경로다. | CW/CCW·시작점 변경 L자+문/창의 canonical anchor checksum, 반전 offset, reopen 길이 수정, dangling/가구 재검사, Snapshot 내 publish→Proposal→Comparison wall ID 불변 R3-FX-01. |

## 재검토 범위

이 표는 사용자의 세 질문을 Core MVP 범위에 무분별하게 넣지 않으면서도 R3-A/R4-A를 승격할 때 필요한 UX·도메인 계약을 문서화한 근거다. Reviewer는 각 행의 문서 위치와 P0/P1/P2 경계가 일치하는지 재검토한다.
