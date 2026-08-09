# Task workspaces

모든 실행 업무는 독립된 태스크 폴더에서 진행한다.

## Naming

`TASK-YYYYMMDD-NNN-short-name`

예: `TASK-20260806-001-define-mvp`

## Lifecycle

```text
proposed → ready → in_progress → agent_review → approved → done
                                      ↑
                                      └ changes_requested
```

Reviewer가 Blocker와 Major가 없음을 확인하면 `approved`로 이동한다.

## Required files

- `TASK.md`: 범위, 소유자, 상태, 의존성, 완료 조건
- `HANDOFFS.md`: 역할 간 전달 기록
- `REVIEW.md`: Reviewer 검토 결과
- `artifacts/`: 해당 태스크의 초안 산출물
