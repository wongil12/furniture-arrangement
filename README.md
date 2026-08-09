# Furniture Arrangement

사용자가 집 구조와 현재 가구 배치를 공유하고, 다른 사용자가 가이드나 파생 재배치안을 제안하는 웹 커뮤니케이션 프로젝트다.

## 멀티에이전트 구성

프로젝트 전용 설정은 `.codex/config.toml`에 있으며 전역 설정을 변경하지 않는다.

| 역할 | 기본 모델 | 추론 수준 | 작업 공간 |
|---|---|---:|---|
| Planner | `gpt-5.6-terra` | `high` | `workspace/planner/` |
| Designer | `gpt-5.6-sol` | `high` | `workspace/designer/` |
| Frontend Developer | `gpt-5.6-sol` | `high` | `workspace/frontend/` |
| Backend Developer | `gpt-5.6-sol` | `high` | `workspace/backend/` |
| Reviewer | `gpt-5.6-sol` | `xhigh` | `workspace/reviewer/` |

`terra`는 반복적인 범위 조정과 문서 작업의 비용/속도 균형을 위해 Planner에 배정했다. 복잡한 공간 UX, 상태 동기화, 데이터 모델과 독립 검증에는 `sol`을 사용한다.

Planner와 Designer는 설치된 Figma 플러그인의 연결 계정을 통해 Figma·FigJam 파일을 직접 생성하고 수정할 수 있다. 다른 역할은 읽기 참조만 하며, 모든 Figma 산출물 링크는 `workspace/shared/FIGMA_INDEX.md`에서 관리한다.

## 시작 방법

1. Codex에서 이 폴더를 프로젝트 루트로 연다.
2. `workspace/shared/SESSION_CONTEXT.md`를 읽어 이전 세션 상태를 복원한다.
3. 저장소를 신뢰해 프로젝트 `.codex/config.toml`이 적용되도록 한다.
4. 루트 에이전트가 `workspace/tasks/`에 태스크를 만들고 `planner`, `designer`, `frontend_developer`, `backend_developer`, `reviewer`에 위임한다.
5. 모든 역할은 태스크의 `TASK.md`와 `HANDOFFS.md`를 통해 상태를 넘긴다.
6. Reviewer 검토 후 Gmail 승인 요청을 보내며, 사용자가 같은 스레드에 명시적으로 승인한 뒤에만 문서를 `docs/`로 승격한다.

역할 설정이 로드되지 않으면 사용 중인 Codex 버전에서 프로젝트별 custom agents 지원 여부와 `config_file` 상대 경로 해석을 확인한다. 역할 지침 파일은 독립적이므로 필요하면 생성 시 동일한 모델·추론 수준·지침을 직접 지정해 사용할 수 있다.

## 디렉터리

```text
.codex/
  config.toml          # 프로젝트 전용 멀티에이전트 설정
  agents/              # 역할별 모델과 지침
apps/
  web/                 # 사용자 웹 앱과 배치 편집기
  api/                 # 인증·게시·배치·댓글 API
packages/
  contracts/           # Web/API 공유 계약
  domain/              # 좌표·치수·배치 버전 도메인 규칙
  ui/                  # 디자인 토큰과 공유 UI
docs/
  product/             # 승인된 기획 문서
  design/              # 승인된 디자인·접근성 명세
  architecture/        # 시스템 구조와 ADR
  api/                 # API·이벤트 문서
infra/                 # DB, 스토리지, 배포와 관측 설정
scripts/               # 저장소 공용 자동화
tests/
  e2e/                 # 앱을 가로지르는 사용자 흐름 검증
workspace/
  shared/              # 진행 상태, 결정, Figma 인덱스, handoff
  tasks/               # 태스크별 범위, 산출물, 리뷰, Gmail 승인 증빙
  planner/             # 제품 기획 초안
  designer/            # UX/UI 초안
  frontend/            # 프론트엔드 조사와 handoff
  backend/             # 백엔드 조사와 handoff
  reviewer/            # 리뷰 보고서
```

## 문서 생명주기

1. 업무마다 `workspace/tasks/<task-id>/`를 만들고 초안은 해당 태스크의 `artifacts/`에서 작성한다.
2. 역할 간 전달과 Reviewer 결과는 태스크 폴더에서 관리한다.
3. Reviewer 검토 완료 후 Gmail로 사용자 승인을 요청한다.
4. 사용자가 같은 Gmail 스레드에 명시적으로 승인한 문서만 `docs/`로 승격한다.
5. 실행 가능한 계약과 코드는 `packages/` 또는 `apps/`에 둔다.
