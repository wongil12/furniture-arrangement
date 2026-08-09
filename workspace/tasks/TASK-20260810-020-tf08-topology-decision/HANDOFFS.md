# Handoffs

## Planner → Backend Developer

- Status: Ready for review
- Requirements: [topology proposal](artifacts/TOPOLOGY_DECISION.md), especially its capability contract, traceability table, and unresolved user choices.
- Changes and verification: planner created one decision proposal only. Requirement trace covers same-origin TLS/proxy/raw-IP boundary; PostgreSQL pool/PITR; Redis rate-only/key-slot behavior; secret rotation; migration identity; cost/privacy/operability; and TF-08 release evidence. No account, credential, deployment, product code, manifest/lockfile, CI, docs, or Figma action occurred.
- Constraints and open decisions: provider/region, residency scope including provider edge logs, availability/RPO/RTO, budget, on-call/retention policy, domain/OIDC/challenge terms require user direction. OQ-05 cleanup remains disabled. Do not begin provider integration while any selected capability is unverified.
- Next role: Backend Developer performs feasibility only against the chosen/default provider; Reviewer decides whether a DEC is ready after user direction. Planner retains decision proposal ownership.
- Completion: Backend provides a capability-by-capability feasibility response and creates the following non-overlapping implementation tasks only after decision acceptance:
  1. `TF08-edge-proxy-privacy` — `infra/production/edge/`, `scripts/verify-proxy-*`; TLS/origin/private reachability, CIDR-hop spoof tests, log-redaction checks.
  2. `TF08-data-recovery-migration` — `infra/production/database/`, `tests/performance/backup-*`, `scripts/verify-migration-*`; DB pool limits, PITR/restore, migration identity/lock/checksum/rollback.
  3. `TF08-rate-secrets-operations` — `infra/production/redis/`, `infra/production/secrets/`, `scripts/verify-redis-*`, `scripts/verify-secret-*`; Redis outage/key-slot behavior, workload identity/rotation runbooks and checks.
  4. `TF08-release-observability` — `.github/workflows/release-*`, `tests/performance/`, `scripts/verify-release-*`; PERF-01~06, staging smoke, alert/dashboard and release evidence aggregation. This task must coordinate the `tests/performance/` exact filenames with task 2 before work starts; task 2 owns recovery files, task 4 owns load files.
- Forbidden to every downstream task unless specifically reassigned: `apps/`, `packages/`, manifests/lockfile, migrations, shared docs/DECISIONS/STATUS/INDEX, Figma, accounts, credentials, and live deployment.

## Backend Developer → Planner

- Status: Ready for review
- Requirements: [backend feasibility](artifacts/BACKEND_FEASIBILITY.md) against [topology proposal](artifacts/TOPOLOGY_DECISION.md), `TECHNICAL_FOUNDATION.md` §§2, 5–7, `IMPLEMENTATION_TASK_MAP.md` TF-08, and `SAFETY_OPERATIONS.md` §§7–12.
- Changes and verification: added `artifacts/BACKEND_FEASIBILITY.md`; checked current primary AWS documentation for Seoul VPC origins/private ALB, CloudFront forwarded-address behavior, ACM/WAF/logging Regions and raw-IP fields, RDS PITR/retention, ElastiCache failover/endpoints, and Secrets Manager private access/version stages. No account, credential, deployment, product code, manifest/lockfile, CI, docs, Figma, shared file, or decision mutation occurred.
- Constraints and open decisions: Option A is technically feasible only after correcting the canonical-address design and rate-store durability assumption. CloudFront/WAF introduces global processing plus `us-east-1` certificate/WAF/logging control-plane requirements; provider logs can contain raw IP. User/legal direction on Korea-only scope, provider log/sampling policy, Redis restart/failover quota bound, and the proposal's existing recovery/budget/on-call/domain/OIDC/OQ-05 choices is required. The task remains `in_progress`, not `agent_review`.
- Next role: Planner incorporates the two corrections and obtains required user direction; then Reviewer decides whether a revised proposal is decision-ready. Backend may verify only the selected capability contract after that direction.
- Completion: revised proposal must name the canonical header/trust chain, specify no-over-allow behavior across Redis restart/failover, and either document approved cross-border/telemetry handling or replace the CloudFront/WAF shape. Only after Reviewer acceptance may the four non-overlapping TF-08 implementation tasks in the Planner handoff be created.
