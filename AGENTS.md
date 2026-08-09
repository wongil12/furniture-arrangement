# Furniture Arrangement Collaboration

이 저장소는 가구 배치안을 게시하고, 다른 사용자가 가이드 또는 재배치안을 제안하는 웹 커뮤니케이션을 만든다.

## 공통 원칙

- 모든 작업은 이 저장소 안에서만 수행한다. 전역 Codex 설정과 저장소 밖 파일을 수정하지 않는다.
- 작업 시작 전 `workspace/shared/SESSION_CONTEXT.md`, `workspace/shared/PROJECT_BRIEF.md`, `workspace/shared/STATUS.md`, `workspace/shared/DECISIONS.md`를 읽는다.
- 역할별 초안과 메모는 `workspace/<role>/`에 둔다.
- 다른 역할이 소비해야 하는 확정 산출물만 `workspace/shared/`에 둔다.
- 공유 문서를 변경하면 `workspace/shared/STATUS.md`에 변경 내용과 다음 담당자를 기록한다.
- API, 데이터 모델, 좌표계, 권한 정책처럼 여러 역할에 영향을 주는 결정은 `workspace/shared/DECISIONS.md`에 기록한다.
- 다른 에이전트의 작업을 임의로 되돌리지 않는다. 충돌 시 Reviewer 또는 Planner에게 조정 요청을 남긴다.
- 비밀값과 실제 사용자 데이터는 커밋하지 않는다.
- 모든 업무는 `workspace/tasks/<task-id>/` 단위로 진행한다. 역할별 workspace는 개인 초안과 조사 메모에만 사용한다.

## 역할과 소유 영역

- Planner: `workspace/planner/`, 제품 범위와 요구사항, 작업 분해 및 우선순위
- Designer: `workspace/designer/`, UX 흐름, 화면/컴포넌트/접근성 명세
- Frontend Developer: `workspace/frontend/`, `apps/web/`, `packages/ui/`
- Backend Developer: `workspace/backend/`, `apps/api/`, `infra/`
- Reviewer: `workspace/reviewer/`, 읽기 중심 검증과 승인 기록

`packages/contracts/`와 `packages/domain/`은 Frontend와 Backend의 공유 영역이다. 한 작업에서는 하나의 소유 역할만 수정하고, 계약 변경은 `workspace/shared/DECISIONS.md`에 기록한 뒤 Reviewer에게 전달한다. 승인된 장기 문서는 `docs/`에 두며 `workspace/`에는 초안과 handoff만 유지한다.

## 태스크 운영

- 새 업무는 `workspace/tasks/TASK_TEMPLATE/`을 복사해 `TASK-YYYYMMDD-NNN-short-name` 형식으로 만든다.
- 태스크의 단일 상태 원본은 해당 폴더의 `TASK.md`다. 전체 목록은 `workspace/tasks/INDEX.md`에 동기화한다.
- 허용 상태는 `proposed`, `ready`, `in_progress`, `agent_review`, `changes_requested`, `approved`, `done`, `blocked`다.
- 각 역할은 `artifacts/`에 산출물을 두고 `HANDOFFS.md`에 다음 담당자와 완료 조건을 기록한다.
- Reviewer가 Blocker와 Major가 없음을 확인하면 `approved`로 이동할 수 있다.
- 여러 태스크가 같은 파일을 수정해야 하면 Planner가 선행 관계와 파일 소유자를 `TASK.md`에 명시한다.

## Reviewer 승인 게이트

- Reviewer가 독립 검토에서 Blocker와 Major가 없음을 확인하면 최종 승인으로 판정한다.
- Reviewer는 검증 근거, 잔여 Minor/Suggestion, 승인 범위를 `REVIEW.md`에 기록한다.
- Blocker 또는 Major가 남아 있으면 `changes_requested`로 반환한다.
- Reviewer 승인 뒤 확정 문서를 `docs/`로 승격하고 후속 태스크를 시작할 수 있다.
- 사용자 Gmail 회신, `APPROVAL.md`, `APPROVAL_EMAIL.md`, 이메일 확인 자동화는 승인 조건으로 사용하지 않는다.

Reviewer는 명시적으로 수정 요청을 받지 않는 한 제품 코드를 직접 고치지 않는다. Planner와 Designer도 구현 요청이 없는 한 제품 코드를 직접 수정하지 않는다.

## Figma 접근 정책

- Planner와 Designer만 연결된 Figma 플러그인을 사용해 Figma 또는 FigJam 문서를 생성·수정할 수 있다.
- Planner는 제품 브리프, 사용자 여정, 기능 맵, 워크숍 보드와 기획 문서를 담당한다.
- Designer는 사용자 흐름, 와이어프레임, 화면, 프로토타입, 디자인 토큰과 컴포넌트 명세를 담당한다.
- 새 파일 생성 전에는 `figma-create-new-file`, 파일 내용 생성·수정 전에는 `figma-use` 스킬을 반드시 읽고 따른다. 화면 설계에는 `figma-generate-design`, 컴포넌트·토큰에는 `figma-generate-library`를 함께 적용한다.
- 기존 파일을 수정하기 전 대상 URL과 파일·페이지 범위를 확인한다. 다른 프로젝트나 개인 파일은 수정하지 않는다.
- 생성하거나 수정한 파일, 페이지, 주요 프레임 링크는 `workspace/shared/FIGMA_INDEX.md`에 기록한다.
- 중요한 요구사항과 결정은 Figma에만 두지 않고 저장소의 공유 Markdown 문서에도 동기화한다.
- Frontend, Backend, Reviewer는 Figma를 읽기 참조만 하며 직접 쓰지 않는다. 쓰기가 필요하면 Planner 또는 Designer에게 handoff한다.

## Handoff 계약

각 handoff는 `workspace/shared/HANDOFF_TEMPLATE.md`를 복사해 작성하며 다음을 반드시 포함한다.

1. 담당 역할과 다음 담당 역할
2. 관련 요구사항 또는 결정 링크
3. 변경 파일과 검증 결과
4. 알려진 제약과 미결정 사항
5. 완료 조건

Reviewer 승인 전 handoff 상태는 최대 `Ready for review`까지만 사용할 수 있다.

## 기본 협업 순서

Planner → Designer 및 Backend → Frontend → Reviewer → 필요한 역할로 수정 반환 → Reviewer 최종 승인.

독립적인 작업만 병렬화한다. 같은 파일을 동시에 수정해야 하면 먼저 소유자를 하나로 정한다.
