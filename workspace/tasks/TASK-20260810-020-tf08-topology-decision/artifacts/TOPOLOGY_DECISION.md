# TF-08 Production Topology Decision Proposal

- Prepared: 2026-08-10 (Asia/Seoul)
- Status: revised proposal for Reviewer decision after Backend feasibility review; no account, credential, or deployment action was taken.
- Requirement source: `TECHNICAL_FOUNDATION.md` §§5–7, `IMPLEMENTATION_TASK_MAP.md` TF-08, and `SAFETY_OPERATIONS.md` §§7–12.

## Decision requested

Approve one launch topology and a production data region. **Recommended default:** AWS, primary data plane in **Asia Pacific (Seoul) / `ap-northeast-2`**, using one same-origin edge hostname. The user-authorized planning defaults are P0 CloudFront/WAF raw-IP-capable logs and sampling disabled, plus public-beta RDS Multi-AZ and Redis replica/failover. This remains a planning decision: operational implementation waits for the residual choices below and Reviewer acceptance.

| Option | Shape | Region/data-residency fit | Cost / operability | Result |
|---|---|---|---|---|
| A — recommended | AWS: CloudFront + WAF/ACM → private ALB → containerized API and static Web; RDS PostgreSQL; ElastiCache Valkey/Redis OSS; Secrets Manager | Keep DB, Redis, API-operated logs, backups, and secrets in Seoul. CloudFront processing is global, while its viewer certificate and CloudFront WAF control-plane/logging resources use `us-east-1`; Option A is unsuitable if Korea-only includes those boundaries. P0 raw-IP-capable edge/WAF logs and sampling are disabled. | One control plane and mature managed integrations. Public beta uses Multi-AZ DB and Redis primary/replica automatic failover; restore and Redis safety recovery must be tested. | Default, subject to residual user/legal choices and Reviewer decision. |
| B — comparable managed-cloud alternative | Google Cloud: global HTTPS load balancer/CDN → Cloud Run/GKE API + static Web; Cloud SQL PostgreSQL; Memorystore Redis; Secret Manager | Use Seoul only if every required service/SKU, backup mode, and log destination is available there at procurement time. Keep primary state and backup in one chosen Korean region; do not infer availability from the global product page. | Similar managed posture; price varies by selected tier, capacity, region, replicas and egress. Requires a new provider-specific proxy/logging/migration runbook. | Viable alternative; no reason to select over A before a Google contract/organization already exists. |
| C — provider-neutral fallback | Any provider satisfying the capability contract below: one TLS edge/reverse proxy, private API origin, managed PostgreSQL with PITR, Redis-compatible rate store, secret manager, private workload identity, regional audit/log controls. | Choose the region only after user declares residency and recovery geography. No cross-region replication or external analytics at P0 without a privacy decision. | Avoids lock-in; shifts integration, support, and evidence burden to TF-08. It is a fallback specification, not a deployable architecture. | Use if AWS is not approved or cannot meet procurement/residency requirements. |

## Recommended topology (Option A)

```text
Browser
  └─ HTTPS https://app.example.kr (CloudFront + WAF, ACM certificate)
       ├─ static SPA origin (private)
       └─ /api/* only → private ALB → API containers (private subnets)
                                      ├─ RDS PostgreSQL (private)
                                      ├─ ElastiCache Valkey/Redis OSS (private)
                                      └─ regional secret manager / workload identity
```

The public hostname is the only browser origin. `/api` is forwarded unchanged to the API; no browser-visible API hostname, permissive CORS, or edge cache for authenticated/safety responses. Public content defaults to `Cache-Control: no-store`; if a later CDN cache is approved, origin authorization remains authoritative and Post-parent surrogate purge failure raises `PUBLIC_CACHE_PURGE_FAILED`.

### Edge, TLS, proxy, and privacy contract

- Terminate TLS at the edge with an approved certificate; redirect HTTP to HTTPS. Edge-to-ALB traffic is HTTPS. Restrict the ALB so it accepts only the selected edge path/origin mechanism, never arbitrary internet traffic.
- Do **not** use `X-Forwarded-For` as the canonical address: CloudFront appends viewer data to it and client input may be present. Forward only the CloudFront-generated `CloudFront-Viewer-Address` on the API behavior. The ALB is reachable only through the CloudFront VPC-origin mechanism and API targets trust the header only from that ALB peer. Require exactly one documented address-plus-port value; missing, duplicate, malformed, or policy-stale input makes anonymous Report `503`, not a guessed IP. Ignore `Forwarded`, `X-Forwarded-For`, and `X-Real-IP` for canonicalization.
- P0 disables CloudFront standard logs, AWS WAF traffic logs, and AWS WAF sampling because they are raw-IP-capable. No raw IP, HMAC marker, cookie, Authorization value, challenge token, session, body, comment, or report detail enters application logs, metrics labels, traces, or audit projections. Enabling any provider raw-IP-capable log later requires explicit legal/privacy approval of processing location, access roles, retention, and deletion behavior.
- API containers, RDS, Redis, and secret endpoints are private-network only. Security groups/ACLs permit only the required source identity/port; no public DB/Redis endpoint.

### PostgreSQL, pool, backup, and migration

- Use managed PostgreSQL with encrypted storage/transport, automated backup/PITR and a separately tested restore. AWS RDS automated backup supports restore to a point during a configured retention period (up to 35 days, with recovery to the last five minutes according to its feature page); set the actual RPO/RTO/retention only after user and legal direction.
- API pool sizing is an evidence parameter, not a guess: set an initial per-replica cap and keep `sum(API max connections) + migration/admin reserve < DB max_connections`; measure saturation, queue wait, transaction duration and errors under PERF-01~06. One long-lived API process must not allocate an unbounded pool.
- P0 launch has one writer endpoint; public beta requires Multi-AZ. Read replicas are not part of correctness or safety command paths. Recovery proof must restore to an isolated target, run migration checksum/compatibility validation, and record measured RPO/RTO without production user data.
- A unique, short-lived **migration workload identity** may run the one-shot migration job. It is separate from the API runtime role, gets only migration/schema privileges, writes the existing advisory-lock/checksum ledger, and cannot be reused by web/API. Release blocks on lock, checksum, expand/backfill/validate/contract compatibility, and API rollback evidence; never claim a destructive Snapshot/audit down migration.

### Redis rate-limit store

- Redis is only the rate-limit reservation store. Sessions, draft cursor membership, anonymous challenge single-use, idempotency records, audit, and product state remain PostgreSQL. Redis unavailability returns `503 SAFETY_DEPENDENCY_UNAVAILABLE` only for new Comment/Proposal/Report commands; Draft, publish, Feedback status, and public GET continue.
- Use a managed cluster-mode-disabled replication group: one primary, a replica in another AZ, automatic failover, and a single primary endpoint. It fits P0’s small reservation keys and avoids cross-slot multi-key behavior. Replication is asynchronous, so persistence alone is not proof that a recent reservation survived. Redis restart, failover, replica promotion, lost reservation state, or indeterminate reservation health fences new Comment/Proposal/Report commands with `503 SAFETY_DEPENDENCY_UNAVAILABLE`; it must never silently reset quota. Reopen only after recorded safe-state evidence, or after an operator-approved quarantine lasting at least the longest effective reservation window.
- Do **not** use cluster mode at launch. If scale requires cluster mode, use a cluster-aware client and make each atomic reservation touch exactly one hash tag, for example `rate:{scopeHash}:operation`; do not run multi-key Lua/function calls across slots. The required evidence includes MOVED/failover handling and key-slot tests.

### Secrets and identity rotation

- Store DB/Redis credentials, OIDC and challenge configuration, cookie/CSRF signing material, and the anonymous-IP HMAC master in the regional secret manager; inject at workload runtime, never into repository, image, CI output, logs, or metrics.
- Separate workload identities: API runtime read-only access to named secret versions; migration job’s distinct DB privilege; CI has no production-secret read permission. Use key/credential-specific dual-read/dual-publish overlap where protocol permits, then revoke old material after verified rollout. HMAC derives current/previous UTC daily keys in memory only; rotation failure makes anonymous Report 503.
- Required runbooks/evidence: ownership, rotation cadence and emergency revoke; last-rotation telemetry without secret value; OIDC redirect/key rotation; challenge JWKS outage; trusted-CIDR change; cache purge; Redis outage; DB restore; migration rollback.

## Provider-neutral capability contract

The fallback may replace AWS only when the selected provider can demonstrate all of the following in the chosen region and contract:

1. One hostname can serve static Web and `/api`, force TLS, keep the API origin private, and provide a documented trusted-proxy address/header boundary.
2. It can control/export/delete or disable raw-IP edge/access logging and disclose log processing/retention location; application telemetry redaction remains under our control.
3. Managed PostgreSQL offers private connectivity, encrypted backups, PITR, measurable isolated restore, and a dedicated migration identity/lock/checksum path.
4. Managed Redis-compatible service supports TTL reservations, an atomic single-key operation, detected restart/failover/state-loss fencing that fails closed for safety commands, and—if clustered—client slot discovery plus hash-tag pinning.
5. A secret manager supports workload identity, versioning, rotation overlap/revocation, audit access, and regional placement.
6. The provider exposes price inputs for region, compute, storage, backup, request/egress, Redis capacity/replicas, secret versions/API calls, logs, WAF, and support; the actual estimate is reproducible with quantities and date.

Failure of any capability pauses provider integration and returns to Planner/Reviewer; it must not be hidden by an application fallback that records raw IP or weakens safety behavior.

## Cost, privacy, and operability assumptions

No dollar total is claimed because traffic, retained GB, RPO/RTO, log retention, support plan, and provider contract are not chosen. Build the approval estimate from the current regional calculator at purchase time:

| Cost driver | Quantity needed for estimate | Decision impact |
|---|---|---|
| API/container + edge/WAF | average/peak requests, vCPU/GiB-hours, GB egress, WAF rules | same-origin proxy adds dynamic edge requests; do not cache safety responses to reduce cost. |
| PostgreSQL | instance/HA posture, GB-month, IOPS, backup/PITR retention, restore drill | availability and recovery cost are explicit, not an implicit free tier assumption. |
| Redis | capacity, replica/failover/cluster count, throughput, recovery/quarantine procedure | P0 does not justify cluster; reservation loss must fence safety commands rather than silently reset quota. |
| secrets/logs | active secret versions, API calls, log ingest/storage/query, provider edge-log retention | raw-IP log handling requires privacy approval before enabling. |

Cost control: set budget and anomaly alerts before public traffic, use on-demand pricing until a stable utilization history exists, and do not buy long-term commitments before the workload/region is approved. AWS RDS pricing is region/instance/deployment/storage/backup/data-transfer dependent; ElastiCache charges by serverless storage/capacity or provisioned nodes; Secrets Manager charges secret storage and API use. Google Memorystore likewise varies by tier, region, capacity, and replicas. These are pricing assumptions, not quotes.

## Choices that require user direction

1. **Provider approval:** AWS Seoul default, a named alternative, or provider-neutral procurement.
2. **Residency scope:** Is South Korea-only required for primary data, backups, secrets, logs, support access, and edge/WAF telemetry? If not, what cross-border processing is permitted?
3. **Availability and recovery:** target RPO, RTO, backup retention, restore-drill cadence, and whether public beta requires Multi-AZ DB plus Redis failover from day one.
4. **Budget:** monthly ceiling, expected request/egress/storage volumes, and whether paid WAF/support/log retention are authorized.
5. **Operations:** named on-call owners for moderation queue, purge/backup/rotation alerts, break-glass policy, and legal approval of OQ-05 Audit/Report retention. Until OQ-05 is decided, destructive Audit/Report cleanup remains disabled.
6. **Domains and identity:** approved production hostname/certificate ownership and OIDC/challenge vendor privacy/region terms. No account setup is authorized by this proposal.

## Traceability and release blockers

| TF-08 gate | Proposal control | Required later evidence |
|---|---|---|
| same-origin edge/TLS/proxy/raw-IP | one public hostname, private origin, CloudFront viewer-address/ALB trust chain, P0 raw-IP-capable logs/sampling disabled | TLS/origin-reachability, spoofed viewer-header, IPv4/IPv6 parser, disabled-log inspection, 503 anonymous-report misconfiguration test |
| secret rotation | regional manager + separate workload identities + overlap/revoke | rotation/revoke and no-secret-leak evidence |
| DB pool/PITR | bounded pool equation, private managed PG, PITR/isolated restore | PERF-01~06, backup/restore RPO/RTO, migration/API rollback |
| Redis/key slot | rate-only, state-loss/restart/failover fencing for safety commands, primary/replica failover; tagged one-slot if clustered | Redis outage, restart/failover/state-loss, replay/reservation, recovery/quarantine and cluster slot tests |
| migration identity | separate one-shot role and advisory-lock/checksum ledger | migration lock/checksum, compatibility and rollback evidence |
| privacy/operability | approved region/log/retention/alert/on-call choices | staging smoke, dashboard/alert recipient, runbooks |

**Release remains blocked** until a provider/region and the six user decisions above are accepted, Backend confirms the selected services meet the fallback capability contract, and the listed TF-08 evidence is independently reviewed.

## Primary sources checked on 2026-08-10

- [AWS Regions and Availability Zones — Seoul `ap-northeast-2`, four AZs](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html)
- [Amazon RDS regional availability — RDS in Seoul](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.RegionsAndAvailabilityZones.html)
- [Amazon RDS features — automated backup/PITR retention and recovery granularity](https://aws.amazon.com/rds/features/)
- [Amazon RDS for PostgreSQL pricing](https://aws.amazon.com/rds/postgresql/pricing/)
- [Amazon ElastiCache pricing](https://aws.amazon.com/elasticache/pricing/)
- [ElastiCache cluster-client slot discovery](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/BestPractices.Clients.Redis.Discovery.html)
- [AWS Secrets Manager pricing](https://aws.amazon.com/secrets-manager/pricing/)
- [CloudFront origin and flat-rate pricing plan documentation](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html)
- [Google Memorystore for Redis pricing inputs](https://cloud.google.com/memorystore/docs/redis/pricing)
- [Azure PostgreSQL Flexible Server PITR](https://learn.microsoft.com/en-us/azure/postgresql/backup-restore/concepts-backup-restore)
