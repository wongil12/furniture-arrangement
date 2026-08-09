# Reviewer final re-review report

- Reviewer: Reviewer
- Reviewed at: 2026-08-07
- Verdict: **Ready for user approval**
- Finding count: Blocker 0 / Major 0 / Minor 2 / Suggestion 0
- Scope: `TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`, Frontend/Backend feasibility reviews, TASK/HANDOFFS, approval placeholders; approved product/architecture/API/test 계약, DEC-002~009, current TASK-002/Figma state

## Verdict rationale

R2는 TF-09-A bootstrap checkpoint를 TF-01보다 먼저 두고 TF-01에서 아직 존재하지 않는 Web/API/package build·unit 완료 조건을 제거했다. 따라서 `TASK-004 done → TF-09-A → TF-01 → TF-02`의 첫 구현 경로는 더 이상 순환하지 않는다. TF-09 single writer, TF-10 승인 test catalog, Reviewer+Gmail approval gate, provider/OQ-05 stop condition도 유지된다. TASK-002는 core frame·Reviewer visual review 완료 후 `user_approval` 상태이며 TF-05/06은 사용자 승인과 explicit UX handoff 전 시작할 수 없도록 최신 상태에 맞춰졌다.

아래 두 Minor는 실행 표와 공유 상태의 추적 정확도 문제이며, 최상위 DAG·승인 gate·역할 소유권·보안/데이터 계약을 바꾸지 않는다. 승인 차단 Blocker/Major가 없으므로 TASK-004는 사용자 승인 요청을 준비할 수 있다.

## Finding resolution

| Finding | 판정 | 확인 근거 |
|---|---|---|
| `TF-MAJ-01` Reviewer·Gmail 승인 전 구현 착수 가능 | **Resolved** | 모든 TF-01~10의 공통 선행은 동일 Gmail thread 사용자 승인까지 반영된 `TASK-004 done`이다. 승인 전 manifest/lockfile/CI/infra/migration/shared package/provider account·secret/제품 코드 변경이 금지된다. |
| `TF-MAJ-02` manifest·lockfile 소유권 누락 | **Resolved** | TF-09 Backend single writer가 root/app/package manifest, root scripts, `.npmrc`, `pnpm-lock.yaml`을 독점한다. 다른 태스크는 dependency request만 넘기고 직렬 checkpoint 뒤 install/build/typecheck 증거를 받는다. |
| `TF-MAJ-03` 정의되지 않은 PUB/TX ID 의존 | **Resolved** | 현재 완료/CI 증거는 실제 정의된 ID만 사용한다. 미정 public/fault case는 TF-10 별도 task에서 실제 ID·입력·기대·FR/NFR mapping을 Reviewer/Gmail 승인받은 뒤에만 TF-03 acceptance에 편입된다. |
| `TF-MIN-01` 상태/handoff 지연 | **Resolved in task artifacts** | TASK/기술 기반/HANDOFFS는 FE·BE feasibility Passed와 Reviewer R2 재검토 대기로 동기화됐다. shared summary의 잔여 지연은 아래 Minor로 분리한다. |
| `TF-MIN-02` challenge vendor 선택 시점 불일치 | **Resolved** | feasibility는 adapter 가능성만 확인한다. vendor/region/cost/privacy 및 account/secret은 TF-08 명시 decision 뒤에만 확정한다. |
| `TF-R2-MAJ-01` TF-01↔TF-09 bootstrap 순환 | **Resolved** | TF-09-A가 `TASK-004 done` 직후 최소 root/app/package manifest와 lockfile, workspace discovery를 단일 writer로 만든다. TF-01은 이 결과 위에서 workspace/CI/compose baseline만 검증하며 Web/API/package build·unit을 선행 완료 조건으로 요구하지 않는다. |
| `TF-R2-MIN-01` TASK-002/Figma 상태 지연 | **Resolved** | TASK-004 TASK·작업 맵·risk는 core frames와 Reviewer visual review 완료, TASK-002 `user_approval`/explicit handoff 대기로 일치한다. TF-05/06 gate는 유지된다. |
| `TF-SUG-01` 경계의 기계 검증 | **Incorporated** | TF-01/09 checkpoint가 conditional export/browser bundle, clean install, affected consumer build/typecheck 검사를 요구한다. |

## Blocker

없음.

## Major

없음.

## Minor

### TF-R3-MIN-01 — TF-02 실행 표의 선행 칸이 최상위 DAG의 TF-01 완료를 생략한다

- 근거: 작업 맵 1절 그래프와 설명은 `TF-09-A → TF-01 → TF-02`를 규범 순서로 제시한다. 그러나 2절 TF-02 row의 선행은 `TF-09 initial checkpoint`만 적어, 표만 따르면 TF-09-A 직후 TF-01과 TF-02를 동시에 시작할 수 있다.
- 재현 절차: `IMPLEMENTATION_TASK_MAP.md` 2절 실행 표만 사용해 TF-02의 선행 충족 여부를 판단한다. TF-09-A 완료만으로 TF-02가 ready로 읽힌다.
- 기대 동작: TF-02 선행을 `TF-01 completed + TF-09-A` 또는 간단히 `TF-01`로 맞춰 그래프와 실행 표가 같은 DAG를 표현하게 한다. 후속 TF-09 dependency checkpoint는 TF-02 결과를 반영하는 별도 checkpoint로 유지한다.
- 담당 역할: Planner

### TF-R3-MIN-02 — shared STATUS와 TASK INDEX의 다음 작업이 현재 Reviewer 최종 단계보다 뒤처져 있다

- 근거: `workspace/shared/STATUS.md` 상단은 TASK-004 FE/BE feasibility와 TASK-002 Reviewer 검토를 아직 대기 중이라고 적고, `workspace/tasks/INDEX.md`의 TASK-004 다음 작업도 FE/BE 기술 타당성 검토다. 실제로 FE/BE는 Blocker/Major/Minor 0으로 통과했고 TASK-002는 `user_approval`, TASK-004는 본 Reviewer 최종 재검토까지 왔다.
- 재현 절차: 세션 재개 시 shared STATUS와 INDEX만 읽어 현재 소유자·다음 handoff를 판단한다.
- 기대 동작: TASK-004를 Reviewer 통과 후 `user_approval` 준비/사용자 회신 대기로, TASK-002를 현재 Gmail 승인 대기로 동기화한다. 이 리뷰의 결과와 다음 담당자를 shared STATUS update log에도 남긴다.
- 담당 역할: Planner 또는 root coordinator

## Architecture, security, and test verification

- Node/TypeScript/pnpm/Turbo, React/Vite/SVG, Fastify/TypeBox, `pg`+Kysely, PostgreSQL/Redis 조합은 P0 규모와 승인된 transaction·geometry·접근성·성능 계약을 구현 가능한 경계로 유지한다.
- PostgreSQL은 domain/audit/idempotency/hashed challenge claim과 Draft snapshot cursor의 권위 저장소이며 Redis는 transaction 전 quota reservation으로 제한된다. Redis·OIDC/JWKS 장애 범위도 승인된 503/공개 읽기 분리와 일치한다.
- server session, PKCE/state/nonce, session-bound CSRF, trusted proxy/HMAC, raw token/jti/IP·restricted note 비노출 경계가 유지된다.
- OQ-05 결정 전 Audit/Report cleanup은 비활성이고 provider/region/topology 미결정 시 production release와 account/secret 생성은 차단된다.
- TF-10은 dangling `PUB-*`/`TX-*`를 임의 구현하지 않고 별도 승인 계약 태스크로 보완한다. 승인 전 `docs/api/TEST_CONTRACT.md`를 수정하거나 미정 ID를 성공 증거로 사용할 수 없다.
- TF-02~08의 제품/증거 경로와 TF-09 manifest/lockfile 경로는 단일 writer이며, Reviewer는 증거만 소비한다.

## Approval readiness and Gmail scope

TASK-004는 Blocker 0 / Major 0이므로 상태 원본을 `user_approval`로 전환하고 Gmail 승인 요청을 준비할 수 있다. Reviewer 판정은 최종 승인이 아니며 메일 발송·회신 판정·상태 전환은 담당 coordinator가 수행한다.

승인 메일은 새 TASK-004 스레드에서 다음 범위를 명시해야 한다.

1. 수신자/제목: `me`, `[Furniture][Approval][TASK-20260807-004-technical-foundation] 기술 기반과 구현 경계 확정`.
2. 승인 대상: `TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`, TASK/HANDOFFS, Frontend·Backend feasibility review와 이 Reviewer report.
3. 승인 의미: P0 구현의 기술 기준, 역할·파일 소유권, `TF-09-A → TF-01 → TF-02` 및 TF-03~10 순서, CI/시험/배포 gate를 승인한다. 명시 승인 뒤 TASK-004가 `done`이 되어야 TF-09-A를 시작할 수 있다.
4. 범위 제외: 실제 제품 코드·manifest/lockfile·CI/infra/migration 생성 결과, exact library patch, provider/region/topology/account/secret, OQ-05 보존 기간, R3-A/R4-A, TASK-002 UX 승인은 이번 승인 자체에 포함되지 않는다.
5. 후속 별도 gate: TF-10의 TEST_CONTRACT 보완은 실제 case ID가 작성된 별도 task에서 다시 Reviewer와 Gmail 승인을 받아야 한다. TF-05/06은 TASK-002의 명시 사용자 승인과 UX handoff 전 시작할 수 없다.
6. 알려진 비차단 사항: 위 Minor 2건은 실행 태스크 생성 전 동기화 대상이며 사용자 승인이 이를 자동 해결하거나 범위 밖 결정을 승인하는 것으로 해석되지 않는다.

같은 Gmail 스레드에서 연결 계정 소유자가 조건 없이 `승인` 또는 `APPROVE`라고 회신한 경우에만 승인 증빙으로 인정한다. 질문·조건부 표현·자동 회신·다른 발신자·새 스레드는 승인으로 판정하지 않는다. 그 전에는 `approved`/`done` 전환, 산출물 승격 또는 TF-09-A 착수를 할 수 없다.

## Verification performed

- root AGENTS, shared session/brief/status/decisions, TASK/INDEX, TASK-004 TASK/HANDOFFS와 두 산출물, FE/BE final feasibility review, approval placeholder를 재검토했다.
- TF-09-A/TF-01의 소유 파일·완료 조건과 현재 README-only app/package 상태를 대조해 bootstrap 순환 제거를 확인했다.
- 승인 product/architecture/API/test 계약과 transaction/auth/safety/cursor/test-ID/운영 gate를 정적으로 대조했다.
- TASK-002 TASK/INDEX/REVIEW에서 core-frame/Reviewer review 완료와 `user_approval` 상태를 확인했다.
- 제품 코드, shared/docs/DECISIONS, TASK/HANDOFFS/INDEX/STATUS, Gmail/Figma는 수정하지 않았고 이 `REVIEW.md`만 갱신했다.

## Final gate

- Technical recommendation: **Ready for user approval**
- Implementation task map: **Ready for user approval; Minor 2 follow-up**
- Overall TASK-004: **Ready for user approval**
- User Gmail approval: **Pending — separate final gate**
