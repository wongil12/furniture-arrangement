# Handoffs

## 2026-08-10: Planner → Frontend Developer / Reviewer

- Status: Ready for review
- Inputs: approved implementation map TF-06, TASK-002 UX/Figma, TASK-008 Web foundation, future TASK-011/012 API handoffs and TASK-013 checkpoint
- Changed artifacts: TASK-014 planning skeleton만 생성했다.
- Verification: TF-06 Web ownership을 TASK-008 app/lib-api/features-auth와 분리했고 API/manifest/lockfile/Figma write를 제외했다.
- Known constraints: TF-03/04/09 승인 handoff 전 실제 endpoint/UI 통합을 시작하지 않는다. dependency가 새로 필요하면 single-writer TF-09 checkpoint를 요청하며 manifest/script를 직접 수정하지 않는다.
- Completion condition: F1~F5, reducer/conflict/recovery, approved UX visual/a11y evidence를 Reviewer가 Blocker/Major 0으로 승인하고 TF-07에 handoff한다.
- Next action: TASK-011/012/013 completion → Frontend TF-06 implementation → TF-07/Reviewer handoff.
