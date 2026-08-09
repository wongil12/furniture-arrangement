# Handoff: TF-04 Comment/Proposal quota port

- From: Backend Developer (TASK-012)
- To: Backend Developer / TASK-011 owner, then Reviewer
- Date: 2026-08-10
- Status: Ready for review

## Goal

TASK-011의 Comment/Proposal command 파일 소유권을 침범하지 않고 SAFE-12/16 quota 정책을 실제 생성 경계에 연결한다.

## Inputs and decisions

- SAFE-12: user/hour Comment 10, Proposal 5.
- SAFE-16: rate-store 장애 시 생성만 503으로 격리한다.
- TASK-011 command는 외부 quota 예약을 DB transaction 시작 전에 호출한다.

## Changed artifacts

- `apps/api/src/safety/quota.ts`: `FeedbackCreationQuota`와 `FeedbackCreationQuotaAdapter`.
- `apps/api/src/safety/safety.test.ts`: Comment 11th, Proposal 6th, 두 operation의 rate-store outage 실행 증거.

## Verification

TF-04 전체 6 files / 52 tests PASS. TASK-011 source, shared contract/domain, migration, manifest/lock은 변경하지 않았다.

## Known constraints and open questions

포트는 구현됐지만 TASK-011 command consumer 연결은 TASK-011 소유자 작업이다. 연결 전에는 해당 consumer의 생성 side effect 격리를 PASS로 주장하지 않는다.

## Acceptance criteria

TASK-011 Comment/Proposal command가 author user ID로 이 포트를 DB transaction 전에 호출하고, 429/503에서 feedback/content/event가 생성되지 않는 consumer test를 추가한다.

## Next action

TASK-011 owner가 포트를 주입하고 consumer test를 남긴 뒤 Reviewer가 두 태스크의 단일 소유권 경계를 확인한다.
