# Post-TF-05 execution order

## Start gates

1. TASK-010 (TF-10), TASK-012 (TF-04 service/ports/security/fault·SQL adapter contract), TASK-015 (TF-02-B migration/grants)는 TASK-007·TASK-009 완료 후 파일 소유가 분리된 범위에서 병렬 착수할 수 있다.
2. TASK-011 (TF-03)은 TASK-010 Reviewer 승인 catalog를 입력으로 받아 착수한다.
3. TASK-011과 TASK-012는 source owner가 각자 dependency request를 준비한 뒤 TASK-013 TF-09-C에만 전달한다. 그 전에는 manifest·lockfile·package script를 수정하지 않는다.
4. TASK-015 Reviewer approval 뒤에만 TASK-012은 approved auth/OIDC/internal-grant schema와 Feedback/Report UPDATE grants를 소비하는 PostgreSQL acceptance를 PASS로 주장할 수 있다.
5. TASK-013은 두 request를 함께 소비하는 Backend single-writer checkpoint다. 이후 TASK-011/012는 dependency-consuming verification을 재개한다.
6. TASK-014 (TF-06)은 TASK-008, TASK-011, TASK-012, TASK-013 완료 handoff 뒤에만 착수한다. 새 dependency가 필요하면 직접 변경하지 않고 후속 TF-09 checkpoint를 요청한다.

## Parallel boundary

- 허용: TASK-010·TASK-012·TASK-015, 그리고 TASK-011과 TASK-012의 파일 소유가 겹치지 않는 구현 구간.
- 금지: TASK-013과 다른 태스크의 manifest/lockfile/package-script 변경, TASK-014와 미완료 API/auth contract 변경, 하나의 shared file 동시 수정.
