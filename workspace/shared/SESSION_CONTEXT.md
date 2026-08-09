# Session Resume Context

이 파일은 Codex 태스크 새로고침, 재시작 또는 컨텍스트 축약 후 작업을 이어가기 위한 영구 체크포인트다.

## User goal

사용자가 집 구조와 현재 가구 배치를 게시하고, 다른 사용자가 가이드 댓글 또는 원본을 보존한 파생 재배치안을 제안하는 웹 커뮤니케이션을 만든다.

## Agent team

| 역할 | 모델 | 추론 | 주요 영역 |
|---|---|---|---|
| Planner | `gpt-5.6-terra` | `medium` | 제품 범위, 요구사항, 태스크 관리 |
| Designer | `gpt-5.6-terra` | `medium` | UX/UI, Figma·FigJam |
| Frontend Developer | `gpt-5.6-terra` | `high` | `apps/web`, `packages/ui` |
| Backend Developer | `gpt-5.6-terra` | `high` | `apps/api`, `infra` |
| Reviewer | `gpt-5.6-terra` | `high` | 독립 검토와 최종 승인 |

설정 원본은 `.codex/config.toml`과 `.codex/agents/*.toml`이다. 전역 Codex 설정은 수정하지 않는다.

## Durable decisions

1. 모든 설정과 작업은 `/Users/kim-wongil/Documents/wongil/furniture-arrangement` 내부에서만 수행한다.
2. Planner와 Designer만 연결된 Figma 플러그인으로 Figma·FigJam을 수정한다.
3. 모든 업무는 `workspace/tasks/<task-id>/` 단위로 진행한다.
4. Reviewer가 Blocker와 Major가 없음을 확인하면 최종 승인된다.
5. Reviewer 승인 뒤 문서를 `docs/`로 승격하고 후속 태스크를 시작한다.
6. Gmail 회신은 승인 게이트로 사용하지 않는다.

## Repository map

- `.codex/`: 프로젝트 전용 멀티에이전트 설정
- `apps/web/`: 웹 클라이언트와 배치 편집기
- `apps/api/`: API
- `packages/contracts/`: Web/API 공유 계약
- `packages/domain/`: 공간·배치 도메인
- `packages/ui/`: 공유 UI와 디자인 토큰
- `docs/`: Reviewer 승인을 받은 장기 문서만 보관
- `infra/`: DB, 스토리지, 배포
- `tests/e2e/`: 통합 사용자 흐름 테스트
- `workspace/tasks/`: 태스크별 실행, 검토, 승인 증빙
- `workspace/shared/`: 상태, 결정, Figma 인덱스, 세션 체크포인트

## Task workflow

`proposed → ready → in_progress → agent_review → approved → done`

수정이 필요하면 `changes_requested`에서 담당 역할로 반환한다. 템플릿은 `workspace/tasks/TASK_TEMPLATE/`에 있다.

## Approval integration state

- Gmail 승인 게이트와 승인 확인 자동화는 2026-08-09 폐기했다.
- 기존 메일과 `APPROVAL*.md`는 과거 감사 이력으로만 보존하며 새 태스크에는 생성하지 않는다.
- 현재 승인 원본은 각 태스크의 `REVIEW.md`다.

## Immediate next actions after refresh

1. 이 파일과 `AGENTS.md`를 읽는다.
2. `workspace/tasks/INDEX.md`와 각 태스크 `REVIEW.md`를 확인한다.
3. Reviewer 승인된 태스크의 다음 handoff를 진행한다.

## Last verified state

- 날짜: 2026-08-06 Asia/Seoul
- 프로젝트 TOML 6개 문법 검증 통과
- 태스크 템플릿 생성 완료
- Figma 접근 정책 생성 완료
- Gmail 승인 회신 자동화 삭제 완료: 2026-08-09
