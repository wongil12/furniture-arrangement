# Handoffs

## Planner → Reviewer

- Status: Ready for review
- Requirements and decisions: [revised topology proposal](artifacts/TOPOLOGY_DECISION.md), [feasibility review](artifacts/BACKEND_FEASIBILITY.md), and [decision resolution](artifacts/DECISION_RESOLUTION.md). The source constraints are `TECHNICAL_FOUNDATION.md` §§5–7, `IMPLEMENTATION_TASK_MAP.md` TF-08, and `SAFETY_OPERATIONS.md` §§7–12.
- Changes and verification: Planner reconciled feasibility without external action. The proposal now declares CloudFront global/`us-east-1` boundaries; P0 CloudFront/WAF raw-IP-capable logs and sampling disabled; strict CloudFront-generated `CloudFront-Viewer-Address` → private ALB → API trust chain (no canonical `X-Forwarded-For`); and restart/failover/state-loss fencing that returns `503` for Comment/Proposal/Report. Public beta requires Multi-AZ PostgreSQL and Redis primary/replica automatic failover. `git diff --check` passes. The task audit was run and reports only `TASK.md=agent_review` versus global `INDEX=in_progress`; INDEX is outside this task's explicitly assigned ownership and was intentionally not changed.
- Constraints and unresolved decisions: numeric RPO/RTO, retention and restore cadence, recovery/quarantine owner, budget/capacity, OQ-05 legal retention, production domain/certificate, and OIDC/challenge vendor privacy terms remain user decisions. If Korea-only includes CloudFront global processing or `us-east-1` control-plane resources, Option A must be rejected for a regional-edge alternative. No account, credential, deployment, source, manifest/lockfile, CI, docs, Figma, or shared DECISIONS/STATUS/INDEX change is authorized.
- Next role: Reviewer. Backend Developer may perform selected-provider evidence work only after Reviewer decision and the residual choices are accepted.
- Completion: Reviewer records Blocker/Major/Minor findings in `REVIEW.md`. Approval may cover this planning boundary only; it does not authorize operational implementation. Any Blocker/Major returns this task to Planner with finding IDs.

## Conditional downstream split after acceptance

The following are scopes only; no implementation task or provider action has been created.

1. `TF08-edge-proxy-privacy`: `infra/production/edge/`, `scripts/verify-proxy-*` — same-origin TLS/private reachability, viewer-address spoof/parser tests, and disabled-log policy evidence.
2. `TF08-data-recovery-migration`: `infra/production/database/`, `tests/performance/backup-*`, `scripts/verify-migration-*` — pool limits, PITR/restore, migration identity/lock/checksum/rollback.
3. `TF08-rate-secrets-operations`: `infra/production/redis/`, `infra/production/secrets/`, `scripts/verify-redis-*`, `scripts/verify-secret-*` — restart/failover/state-loss fence, replay/key-slot behavior, workload identity and rotation evidence.
4. `TF08-release-observability`: `.github/workflows/release-*`, `tests/performance/`, `scripts/verify-release-*` — PERF-01~06, staging smoke, alerts/dashboard and release aggregation. It must reserve exact `tests/performance/` filenames with task 2 before work starts; task 2 owns recovery files and task 4 owns load files.

All downstream scopes exclude `apps/`, `packages/`, manifests/lockfile, migrations, shared docs/DECISIONS/STATUS/INDEX, Figma, accounts, credentials, and live deployment unless separately reassigned.
