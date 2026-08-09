# Gmail approval request

- To: `me`
- Subject: `[Furniture][Approval][TASK-20260807-001-define-mvp] MVP 범위와 요구사항`
- Gmail thread ID: `19fda5242656bf80`
- Gmail message ID: `19fda5242656bf80`
- Sent at: 2026-08-07 12:44:20 KST

## Body

안녕하세요.

`TASK-20260807-001-define-mvp`의 협업 검토와 독립 Reviewer 재검토가 완료되어 승인을 요청드립니다.

### 승인 대상

- MVP 제품 브리프와 핵심 사용자 흐름 F1~F4
- 기능 요구사항 FR-01~FR-15 및 비기능 요구사항
- 실행 로드맵과 E2E-01~09 검증 기준
- DEC-002~007 Proposed 기준선

### 결정된 MVP 범위

- 인증 기반 2D 단일 직사각형 방과 최대 20개 가구 배치
- 초안 저장·재진입과 불변 Snapshot/Post 게시
- 가이드 댓글과 원본 보존형 파생 Proposal
- 원안·제안 비교와 키보드·화면 낭독기용 비교 표
- 공개 전 개인정보 고지, 작성자 withdraw, 신고, 운영자 takedown과 남용 제한

### Reviewer 결과

- Verdict: Ready for user approval
- Blocker 0 / Major 0 / Minor 5 / Suggestion 2
- 기존 Major 4개는 모두 해결 확인

### 승인 후 후속 작업

1. 승인된 기획 문서를 `docs/product/`로 승격
2. Designer의 Figma UX·접근성 명세
3. Backend의 도메인·API·안전 계약
4. 계약 조정 후 Frontend/Backend 구현

### 잔여 Minor·운영 위험

- 공개 확인과 withdraw/신고 흐름의 UI 상세 분리
- Post 회수 후 Snapshot 직접 접근 차단 계약
- 익명 신고 IP 가명처리, TTL, trusted proxy 기준
- P0 성능 예산과 WCAG·지원 환경 확정
- 운영자 권한, 신고 SLA·보존·통지 정책은 후속 운영 계약에서 구체화

승인하려면 **이 메일 스레드에 `승인`이라고 명시적으로 회신**해 주세요.

수정이 필요하면 `수정 요청: <내용>` 형식으로 회신해 주세요. 승인 회신 전에는 문서를 최종 승인 영역으로 승격하지 않습니다.

## Re-approval reply

1. 비직사각형 직접 그리기는 가능하다. Core MVP는 안정성을 위해 직사각형으로 출시하고 R3-A에서 최대 12벽 단일 직교 다각형 직접 그리기를 Shape spike와 canonical wall/문·창 anchor 검증 뒤 추가한다.
2. 3D는 가능하다. 2D `geometryVersion` 호환성을 먼저 확보하고 R4-A에서 벽과 가구 프록시를 포함한 읽기 전용 3D 프리뷰로 가치·성능을 검증한다. 3D 편집과 실제 자산은 후속 단계다.
3. Post+Comment+Proposal 구조는 배치 조언의 맥락 보존에 적합하다. P0에는 작성자의 `planned`/`declined` 피드백 상태를 추가하며, 답글·앵커·알림은 P1로 둔다. P0는 결정 확인 루프이며 실시간 대화형 커뮤니케이션 완결로 표현하지 않는다.

Reviewer 결과: Ready for user re-approval, Blocker 0 / Major 0 / Minor 4 / Suggestion 2.
