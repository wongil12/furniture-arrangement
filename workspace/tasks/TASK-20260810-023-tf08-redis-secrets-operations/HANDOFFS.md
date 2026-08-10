# Handoffs

## Backend Developer → Reviewer

- Status: Ready for review
- Requirement: DEC-015; TASK-020 `artifacts/BACKEND_FEASIBILITY.md` and
  `artifacts/TOPOLOGY_DECISION.md` Redis and secret-rotation boundaries.
- Changes and verification: Added static non-live contracts and fixtures under
  `infra/production/redis/` and `infra/production/secrets/`, plus
  `scripts/verify-redis-safety.mjs` and `scripts/verify-secret-rotation.mjs`.
  The Redis verifier passes 11 static cases covering healthy reservation,
  unavailable store, state loss, unverified restart/failover, malformed and
  cross-slot keys, stored replay during outage without another reservation,
  and the non-safety Draft boundary. The secret verifier passes 7 static cases
  covering API/migration/CI separation, current/previous overlap, revoked old
  material, and anonymous-report rotation failure. Evidence commands, hashes,
  and non-live boundary are in `artifacts/VERIFICATION.md`; `git diff --check`
  passes.
- Constraints: No cloud account, secret value, secret locator, provider
  identity, live Redis, database, network request, app/API/contracts/domain,
  manifests/lockfile, CI, docs, Figma, shared status/index/decision, or TASK-024
  concurrent work was changed. Local Node is v22.22.0, which is not a claim for
  the distinct Node 24 production gate.
- Completion: Reviewer confirms new Comment/Proposal/Report commands fence
  Redis state loss/unavailability/slot uncertainty with the exact 503 code;
  matching stored replays never reserve again; workload identities are
  separated; templates carry no values; and no live proof is claimed. Blocker
  or Major returns this task to `changes_requested`; otherwise approve under
  DEC-012.
