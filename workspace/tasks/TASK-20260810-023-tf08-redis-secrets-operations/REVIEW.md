# TASK-20260810-023 Review — TF-08 Redis, secrets, and operations evidence

- Reviewer: Reviewer
- Reviewed: 2026-08-10 (Asia/Seoul)
- Decision: **Approved**
- Scope: `infra/production/redis/`, `infra/production/secrets/`, their two
  deterministic verifier scripts, and this task's submitted artifacts only.

## Result

| Severity | Count |
| --- | ---: |
| Blocker | 0 |
| Major | 0 |
| Minor | 0 |
| Suggestion | 0 |

## Independent verification

```text
$ bash .codex/skills/furniture-task-workflow/scripts/task_audit.sh TASK-20260810-023-tf08-redis-secrets-operations
OK TASK-20260810-023-tf08-redis-secrets-operations status=agent_review

$ node scripts/verify-redis-safety.mjs
PASS TF-08 Redis safety contract: 11 static fixtures cover healthy reservation, outage, state loss, restart/failover, one-slot safety, and stored replay; no Redis, cloud, database, or network calls made.

$ node scripts/verify-secret-rotation.mjs
PASS TF-08 secret contract: 7 static fixtures cover separated workload identities, current/previous overlap, revocation, and critical rotation failure; no secret manager, cloud, database, or network calls made.

$ git diff --check
(exit 0)
```

The seven SHA-256 input hashes in `artifacts/VERIFICATION.md` match the current
contract, fixture, and verifier files. Both verifiers import only Node built-in
filesystem/path modules and read local JSON; they contain no cloud SDK,
network, Redis, database, shell-child-process, or live mutation path.

## DEC-015 safety assessment

- New safety commands are exactly `COMMENT`, `PROPOSAL`, and `REPORT`.
  `REDIS_UNAVAILABLE`, reservation state loss, indeterminate health,
  unverified restart/failover, MOVED/slot mismatch, and malformed/cross-slot
  reservation keys all deterministically return `503
  SAFETY_DEPENDENCY_UNAVAILABLE`.
- A reservation is constrained to one `rate:{scopeHash}:operation` key with a
  64-character SHA-256 tag. Cluster upgrades remain gated on a cluster-aware
  client, MOVED handling, and the same one-tag rule. Reopening is limited to
  recorded safe-state evidence or an adequate approved quarantine; no provider
  state/window is falsely claimed.
- The only non-safety fixture, `DRAFT_SAVE`, remains accepted without a Redis
  reservation during outage. A matching stored PostgreSQL idempotency replay
  is accepted without a second Redis reservation; a hash mismatch is a 409.
  Thus the outage fence applies to new safety commands rather than unrelated
  work, while preserving an already-recorded replay.

## Secret-policy assessment

- API runtime, one-shot migration, and CI are separate workload identities.
  API cannot read the migration credential; migration can read only that
  credential; CI cannot read any production secret class.
- Rotation requires `AWSCURRENT`/`AWSPREVIOUS` overlap and verified rollout
  before old-material revocation. The revoked-previous fixture rejects access;
  anonymous-IP HMAC-master rotation failure rejects the affected Report path
  with the same 503 safety code.
- The evidence remains an unbound `TEMPLATE` with closed keys and `null`
  execution fields. The verifier rejects arbitrary template strings/fields;
  submitted policy and fixture data contain only secret classes and states, not
  secret values, locators, credentials, endpoints, or account identifiers.

## Boundary and handoff

This is static, non-live evidence only. It neither proves nor authorizes a
cloud account, actual workload policy, secret-version access, rotation or
revocation, Redis restart/failover/MOVED drill, measured reservation window,
or provider inspection. Those remain required TF-08 release inputs under
separate operational authority.

Under DEC-012, Blocker 0 and Major 0 approve this task's submitted scope. The
coordinator may synchronize the task state and consume this evidence for the
separate release-readiness gate.
