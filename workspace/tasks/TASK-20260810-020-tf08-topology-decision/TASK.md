# TASK-20260810-020: TF-08 production topology decision

- Status: in_progress
- Owner: Planner
- Contributors: Backend Developer
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-016, TASK-20260807-004
- Blocks: TF-08 operational implementation and release gate
- Files owned by this task: this task folder; decision proposal only, no shared decision mutation until Reviewer handoff

## Goal

Produce a decision-ready production topology recommendation and a provider-neutral fallback without creating accounts, secrets, or deployments.

## Scope

### Included

- Region/provider option matrix, same-origin edge/TLS, trusted proxy, raw-IP logging boundary.
- PostgreSQL pool/PITR, Redis topology/key-slot, secret rotation, migration identity.
- Cost/privacy/operability assumptions and explicit release blockers.

### Excluded

- Provider signup, credentials, deployment, product code, manifests/lockfile, CI, docs, Figma.

## Inputs and decisions

- `docs/architecture/TECHNICAL_FOUNDATION.md`
- `docs/architecture/IMPLEMENTATION_TASK_MAP.md`
- `docs/architecture/SAFETY_OPERATIONS.md`

## Deliverables

- Decision option matrix and recommended topology under `artifacts/`.
- Backend feasibility handoff and downstream TF-08 task split.

## Acceptance criteria

- Recommendation covers every TF-08 topology gate and identifies assumptions requiring user choice.
- No external account, credential, or deployment action occurs.
- Downstream operational evidence has non-overlapping file ownership.

## Verification

- Requirement trace against TF-08 map and safety operations.

## Risks and open questions

- Provider, region, budget, and data-residency choices may require explicit user direction before implementation.

## Next action

- Backend Developer performs capability-by-capability feasibility review of the AWS Seoul default and provider-neutral fallback; user direction and Reviewer decision remain required before operational implementation.
