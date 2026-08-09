# Gmail approval request

- To: `me` (연결된 Gmail 계정, 실제 주소는 저장소에 기록하지 않음)
- Subject: `[Furniture][Approval][TASK-20260807-005-workspace-bootstrap] TF-09-A bootstrap version pins and lockfile`
- Gmail thread ID: `19fe68934b1e0686`
- Gmail message ID: `19fe68934b1e0686`
- Sent at: 2026-08-09 21:39:39 KST

## Body

안녕하세요.

`TASK-20260807-005`의 TF-09-A bootstrap 공급망 기준선에 대한 승인을 요청드립니다.

### 승인 범위

- Node engine `>=24 <25`, pnpm `11.16.0`, Turborepo `2.10.7`, TypeScript `7.0.2`
- pnpm-generated lockfile 및 root+5 workspace bootstrap manifest
- DEC-010의 minimal `pnpm-workspace.yaml` 생성 → TASK-006 인수 경계

### 검증 결과와 알려진 제약

- manifest JSON 6개, workspace discovery 6개, registry-enabled frozen install, warmed-state frozen offline drift 재확인을 통과했습니다.
- lockfile SHA-256: `326a4b5cd2c2375b9705d56b7a8350311cd070c4662aeeefe646b741eabe19ef`
- cold-cache offline tarball 부재는 bootstrap CI 요구가 아니며, 제품 build/lint/test/typecheck는 아직 구현되지 않아 `NOT_IMPLEMENTED` 상태입니다.
- 이 승인은 TF-01 이후의 Node image digest, CI/compose, 제품 코드/API/domain, provider account/secret을 포함하지 않습니다.

승인하려면 이 메일 스레드에 `승인`이라고 회신해 주세요.
수정이 필요하면 `수정 요청: <내용>` 형식으로 회신해 주세요.

명시 승인 전에는 TASK-005를 `approved`/`done`으로 바꾸거나 TASK-006을 시작하지 않습니다.
