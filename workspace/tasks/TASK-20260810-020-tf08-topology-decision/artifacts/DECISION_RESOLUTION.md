# TF-08 Decision Resolution

- Prepared: 2026-08-10 (Asia/Seoul)
- Status: Ready for Reviewer decision; planning only. No provider account, credential, deployment, or shared decision was changed.

## Applied default assumptions

1. The launch candidate is AWS with the primary data plane in `ap-northeast-2` (Seoul).
2. P0 disables CloudFront standard access logging, AWS WAF traffic logging, and AWS WAF sampled requests. They are raw-IP-capable controls and must stay disabled unless a later privacy/legal decision explicitly approves their location, access, retention, deletion, and purpose.
3. Public beta requires RDS PostgreSQL Multi-AZ and a cluster-mode-disabled Redis/Valkey replication group with a cross-AZ replica and automatic failover.
4. Redis reservation state is safety-critical for Comment, Proposal, and Report admission. A restart, failover, replica promotion, lost reservation state, or indeterminate reservation health fences all three commands with `503 SAFETY_DEPENDENCY_UNAVAILABLE`; it never resets quota or falls back to raw-IP storage. Recovery requires recorded evidence that the reservation state is safe, or an operator-approved quarantine lasting at least the longest effective reservation window before reopening commands.

## Feasibility reconciliation

- CloudFront is global, and its viewer certificate plus CloudFront WAF control-plane/logging resources require `us-east-1`. Therefore “Seoul” applies to the API, PostgreSQL, Redis, secrets, backups, and application-operated telemetry; it does not imply Korea-only CloudFront processing or control plane. If Korea-only includes those boundaries, Option A is rejected and a regional-edge alternative must be selected.
- `X-Forwarded-For` is not canonical: CloudFront appends viewer data and client input can be present. The only planned anonymous-address input is a behavior-whitelisted, CloudFront-generated `CloudFront-Viewer-Address`. The private ALB accepts traffic only through the CloudFront VPC-origin path; API targets accept it only from that ALB peer. The parser requires exactly one documented address-plus-port value, normalizes IPv4/IPv6 before the in-memory HMAC, and rejects absent, duplicate, malformed, or policy-stale input with anonymous Report `503`. `Forwarded`, `X-Forwarded-For`, and `X-Real-IP` are ignored for canonicalization.
- Redis remains rate-reservation-only; PostgreSQL remains authoritative for idempotency, challenge claims, sessions, cursors, audit, and product state. “TTL-only/non-durable is sufficient” is removed: the fail-closed fence above is the minimum public-beta policy, with restart/failover/replay/quota tests required before release.

## Residual decisions still required

- Numeric RPO/RTO, backup retention, restore-drill cadence, recovery/quarantine operational owner, and monthly budget/capacity estimate.
- Legal decision for OQ-05 Audit/Report retention; destructive cleanup remains disabled.
- Production domain/certificate ownership and OIDC/challenge vendor, privacy, and regional-processing terms.
- If a stricter Korea-only residency interpretation is required, selection of a non-CloudFront regional edge/provider instead of Option A.

## Reviewer decision requested

Accept the revised AWS Seoul candidate and these safety/privacy boundaries as the TF-08 planning decision, subject to the residual choices above. Operational implementation stays blocked until those choices and the later provider evidence are accepted.
