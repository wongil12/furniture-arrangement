# TF-08 edge/proxy/privacy deterministic verification

- Recorded: 2026-08-10 (Asia/Seoul)
- Scope: static templates and local verifier only. No cloud account, DNS, certificate, secret, credential, network request, or deployment was created or changed.
- Decision trace: `DEC-015`; TASK-020 `artifacts/BACKEND_FEASIBILITY.md` and `artifacts/TOPOLOGY_DECISION.md`.

## Command and result

```text
$ node --version
v22.22.0
$ node scripts/verify-proxy-contract.mjs
PASS TF-08 edge contract: 10 proxy fixtures, edge remove/overwrite/inject provenance enforced, 7 raw-IP telemetry controls disabled; no network or cloud calls made.
$ git diff --check
(exit 0)
```

The verifier uses only Node built-ins and reads the four repository artifacts;
it has no package installation, provider SDK, environment credential, or network
dependency. The command is repeatable from the repository root. It was executed
with the locally available Node 22.22.0; no claim is made that this replaces the
repository's separate Node 24 production-build gate.

## Covered controls

| Requirement | Deterministic evidence |
|---|---|
| Same-origin and private topology | One `/api/*` behavior, HTTPS viewer/origin rules, no public API hostname/CORS/cache, and private static/API/PostgreSQL/Redis origins are asserted. The API ALB accepts only the CloudFront VPC-origin service-managed security-group mechanism. |
| Canonical viewer address | The only origin-forwarded address header is `CloudFront-Viewer-Address`. The edge-origin request policy must remove any viewer-supplied instance, inject/overwrite the CloudFront-generated value, then forward that generated value only. Acceptance also requires the declared generated-after-removal provenance, one valid IPv4-or-IPv6 address-plus-port value, the current policy version, and the private-ALB authenticated peer. |
| Spoof and fault handling | Ten fixtures include valid IPv4/IPv6 plus XFF spoof, a same-name viewer-supplied canonical-header spoof, `Forwarded`/`X-Real-IP`, missing, duplicate, malformed, public-peer spoof, and stale-policy cases. Every unsafe input is rejected; the template specifies anonymous-safety HTTP 503. An isolated weakened-policy copy exits nonzero when removal is changed to pass-through. |
| Raw-IP boundary | CloudFront standard and real-time logs, WAF traffic logs and sampling, ALB access logs, application raw-IP request fields, and metric/trace raw-IP labels are all asserted `false`. |

## Input SHA-256

```text
a309e488b649d57cb0620e45a36636aa68edf541f8e5365fa709ad7538fd36d7  infra/production/edge/edge-policy.json
39e81926a3c0c199c9011e03bea0480a294ebc042d9c27e1e6b26922acfdd098  infra/production/edge/trusted-viewer-address-policy.json
247c506ad8b7854d07b1fa0ec6bb6efe57cb609284bd21e0157b11e96c329e0e  infra/production/edge/proxy-request-fixtures.json
19974bc00eb3d5a14a58f41b43c332525383a682c54cec1541d2aaffa043ff7b  scripts/verify-proxy-contract.mjs
```

## Non-live and release boundaries

These templates intentionally do not prove a selected AWS account's actual
CloudFront origin-request policy, VPC-origin security group, ALB reachability,
certificate, WAF state, or logging controls. Applying this contract to an
account, any provider-specific inspection, and browser/origin reachability tests
remain blocked pending the DEC-015 residual operations, privacy, domain, and
provider decisions. Any enabled raw-IP-capable telemetry requires a new explicit
privacy/legal decision and evidence outside this task.

## Task-audit boundary

After this task was moved to `agent_review`, the exact task audit reports
`TASK.md=agent_review` versus `INDEX.md=ready`. `workspace/tasks/INDEX.md` is a
shared file explicitly outside this task's assigned ownership, so it was not
changed here. The coordinator must synchronize that index entry before the
global task audit can pass.
