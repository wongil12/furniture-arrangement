# TASK-20260810-021: TF-08 edge, proxy, and privacy evidence

- Status: done
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-020
- Blocks: TF-08 release readiness
- Files owned by this task: `infra/production/edge/`, `scripts/verify-proxy-*`, this task folder

## Goal

Create deployment-neutral, fail-closed evidence for same-origin TLS/proxy trust and P0 raw-IP logging boundary under DEC-015.

## Scope

### Included

- CloudFront/private-origin configuration contract templates and verification scripts.
- Canonical generated-address header trust, spoof/missing/malformed fail-closed cases.
- P0 raw-IP-capable log/sampling disablement evidence template.

### Excluded

- AWS account resources, credentials, DNS/certificates, live deployment, application source, manifests/lockfile, CI, docs, Figma.

## Acceptance criteria

- Scripts reject client-controlled forwarding headers and invalid trust boundaries.
- Templates forbid public API/DB/Redis exposure and raw-IP-capable P0 logging/sampling.
- No live cloud mutation is attempted.

## Next action

- Reviewer independently rechecks the `TF08-MAJ-01` provenance remediation and records findings in `REVIEW.md`. This submission does not authorize an AWS account, DNS/certificate, credential, live deployment, or provider inspection.
