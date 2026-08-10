# TASK-20260810-021 Review — TF-08 edge/proxy/privacy

- Reviewed: 2026-08-10 (Asia/Seoul)
- Status: **Approved — static, non-live contract only**
- Findings: Blocker 0 / Major 0 / Minor 0 / Suggestion 0
- Scope: `TASK.md`, task artifacts and handoff, DEC-015, `infra/production/edge/`, and `scripts/verify-proxy-contract.mjs` only.

## Findings

| Severity | ID | Resolution |
|---|---|---|
| Resolved Major | TF08-MAJ-01 | The origin-request contract now requires this exact ordered boundary: remove every viewer-supplied `CloudFront-Viewer-Address`, inject/overwrite the CloudFront-generated value, then forward the generated value only. The verifier checks the complete ordered policy and only accepts fixture provenance `cloudfront-generated-after-viewer-removal`. The same-name viewer-header spoof fixture uses `viewer-supplied` provenance and rejects, even with a syntactically valid address and private-ALB peer. |

The static contract also continues to require HTTPS and same-origin `/api/*`, private/no-public-endpoint API/PostgreSQL/Redis/static origins, the CloudFront VPC-origin service-managed ALB source, and all seven listed P0 raw-IP-capable telemetry controls disabled. This is deliberately repository-only evidence; it makes no claim about an AWS account, live edge/ALB reachability, provider logging state, DNS/certificate, or deployment.

## Independent verification

- `node scripts/verify-proxy-contract.mjs` under Node `v22.22.0` — PASS: 10 fixtures, explicit remove/overwrite/inject provenance, and 7 disabled raw-IP telemetry controls.
- Weakened-policy test in an isolated local copy: changed only `viewerSuppliedCanonicalHeader` from `remove` to `pass-through`; `node scripts/verify-proxy-contract.mjs --edge-dir <copy>` failed with the ordered-provenance assertion and exit 1.
- Static inspection of the verifier confirms Node built-in local file/JSON/IP operations only; it invokes no network, cloud SDK, credentials, provider operation, or deployment action.
- `node --check scripts/verify-proxy-contract.mjs`, `git diff --check -- infra/production/edge scripts/verify-proxy-contract.mjs workspace/tasks/TASK-20260810-021-tf08-edge-proxy-privacy`, and `bash .codex/skills/furniture-task-workflow/scripts/task_audit.sh TASK-20260810-021-tf08-edge-proxy-privacy` — PASS.

Blocker 0 / Major 0. Under DEC-012, TASK-021's owned static edge/proxy/privacy evidence is **Approved**. The approval does not authorize a cloud account, network request, provider inspection, DNS/certificate, deployment, or any claim that live provider configuration has been verified.

Reviewer modified only this review record; no product source, infra, scripts, shared INDEX/STATUS/DECISIONS, or other task was changed.
