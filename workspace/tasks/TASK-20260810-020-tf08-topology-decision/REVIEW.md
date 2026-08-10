# TASK-20260810-020 Review — TF-08 topology planning boundary

- Reviewed: 2026-08-10 (Asia/Seoul)
- Status: **Approved — planning decision only**
- Findings: Blocker 0 / Major 0 / Minor 0 / Suggestion 0
- Review scope: `TASK.md`, `HANDOFFS.md`, `artifacts/BACKEND_FEASIBILITY.md`, `artifacts/DECISION_RESOLUTION.md`, `artifacts/TOPOLOGY_DECISION.md`; `TECHNICAL_FOUNDATION.md`, `IMPLEMENTATION_TASK_MAP.md`, and `SAFETY_OPERATIONS.md`.

## Findings

No Blocker, Major, Minor, or Suggestion findings.

The reconciled proposal faithfully captures the requested launch defaults:

1. AWS is the default and the primary data plane is Seoul (`ap-northeast-2`). CloudFront global processing and the CloudFront viewer-certificate/WAF `us-east-1` control-plane boundary are explicitly allowed for this default; the proposal does not misrepresent that as Korea-only processing. A later stricter Korea-only requirement is correctly a condition that rejects Option A rather than an implicit exception.
2. P0 disables CloudFront standard access logs, AWS WAF traffic logs, and WAF sampled requests. The proposal does not overstate this as eliminating all provider-side processing: any later raw-IP-capable provider log requires an explicit location, access, retention, deletion, and legal/privacy decision.
3. `X-Forwarded-For` is not trusted for canonicalization. The proposed CloudFront-generated `CloudFront-Viewer-Address` path is bounded by a private CloudFront VPC-origin ALB, an explicit origin-request allowlist, a strict single address-plus-port parser, and anonymous Report `503` on missing, duplicate, malformed, or stale input. It remains correctly listed for deployment-time spoof/parser evidence; no current configuration or unverified header behavior is claimed as a completed security control.
4. Public beta requires RDS PostgreSQL Multi-AZ and a cross-AZ Redis/Valkey primary-plus-replica replication group with automatic failover. The proposal correctly treats ordinary replication as asynchronous and does not claim Redis quota durability from replicas or persistence alone. Restart, failover, promotion, lost reservation state, or indeterminate health fence new Comment, Proposal, and Report commands with `503 SAFETY_DEPENDENCY_UNAVAILABLE`; reopening needs recorded safe-state evidence or a quarantine at least as long as the effective reservation window.

## Decision readiness and remaining boundary

The planning boundary is decision-ready. This approval does **not** approve a deployment, provider account, credentials, secrets, production configuration, or TF-08 operational implementation.

Release and selected-provider work remain blocked until the still-explicit choices are accepted: numeric RPO/RTO, backup retention and restore-drill cadence, recovery/quarantine owner, capacity and budget, OQ-05 Audit/Report retention/legal basis, production domain/certificate ownership, OIDC/challenge vendor privacy and regional terms, and any user change to the stated CloudFront global/`us-east-1` allowance. The required proxy-spoof, disabled-log inspection, Redis restart/failover/state-loss, recovery/quarantine, PITR/restore, migration, performance, alert, and runbook evidence remains a later TF-08 gate.

## Verification

- `bash .codex/skills/furniture-task-workflow/scripts/task_audit.sh TASK-20260810-020-tf08-topology-decision` — PASS (`agent_review`).
- `git diff --check -- workspace/tasks/TASK-20260810-020-tf08-topology-decision` — PASS.
- AWS documentation spot-check: CloudFront documents `CloudFront-Viewer-Address` as an origin-request header and `X-Forwarded-For` append behavior; VPC origins support a private ALB with a CloudFront service-managed security group; WAF logs contain `clientIp`; and ElastiCache documents asynchronous replication data-loss risk on failover. These support the proposal's caveats and later evidence requirements, not a claim of completed deployment assurance.

Reviewer did not modify product source, infra, CI, manifests/lockfile, architecture docs, shared INDEX/STATUS/DECISIONS, or any other task.
