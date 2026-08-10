# TF-08 Redis and secret-operation deterministic verification

- Recorded: 2026-08-10 (Asia/Seoul)
- Scope: static local contracts and fixture evaluators only. No Redis,
  PostgreSQL, secret manager, cloud account, network request, credential,
  secret value, provider identity, restart, failover, rotation, or revocation
  was created, contacted, changed, or claimed as executed.
- Decision trace: DEC-015; TASK-020 `artifacts/BACKEND_FEASIBILITY.md` and
  `artifacts/TOPOLOGY_DECISION.md`.

## Commands and result

```text
$ node --version
v22.22.0
$ node scripts/verify-redis-safety.mjs
PASS TF-08 Redis safety contract: 11 static fixtures cover healthy reservation, outage, state loss, restart/failover, one-slot safety, and stored replay; no Redis, cloud, database, or network calls made.
$ node scripts/verify-secret-rotation.mjs
PASS TF-08 secret contract: 7 static fixtures cover separated workload identities, current/previous overlap, revocation, and critical rotation failure; no secret manager, cloud, database, or network calls made.
$ git diff --check
(exit 0)
```

The verifiers use only Node built-ins and local JSON files. They have no
package-install, environment-credential, provider SDK, shell-child-process, or
network dependency. These commands used the locally available Node v22.22.0;
they do not replace the repository's separate Node 24 production-build gate.

## Covered controls

| Requirement | Deterministic evidence |
|---|---|
| Redis safety state | Redis is reservation-only; PostgreSQL keeps product truth, audit, idempotency, and sessions. New Comment/Proposal/Report operations fence unavailable, state-loss, indeterminate, failover-unverified, MOVED/slot mismatch, and malformed/cross-slot-key cases with `503 SAFETY_DEPENDENCY_UNAVAILABLE`. |
| One-slot reservation | An atomic reservation is one key matching `rate:{scopeHash}:operation`, with a SHA-256 scope hash. Future cluster-mode use requires a cluster-aware client, MOVED handling, and exactly one hash tag per atomic reservation. |
| Outage/replay boundary | A matching stored PostgreSQL idempotency record is replayed without any Redis reservation, including during an outage. Hash mismatch is a 409 conflict. Redis outage does not fence the non-safety Draft-save boundary. |
| Restart/failover recovery | Reopening is limited to recorded safe-state evidence or an operator-approved quarantine at least as long as the measured effective reservation window. The static template leaves that duration and provider evidence `null`. |
| Secret identity separation | API runtime can read only runtime classes; the migration workload can read only its dedicated migration credential; CI has no production-secret read. |
| Rotation/revocation | Rotation distinguishes `AWSCURRENT` and `AWSPREVIOUS`, requires overlap and verified rollout before revocation, requires old-material revocation, and rejects anonymous Report with the same 503 code when the anonymous-IP HMAC master rotation fails. |
| No-value template boundary | The evidence template has a closed key set and permits only fixed schema/state/class strings and `null` execution fields. The verifier rejects added template fields or arbitrary strings, preventing secret values and provider identifiers from being represented in the repository template. |

## Input SHA-256

```text
ea02aa3bef7f8f61d59e47e1ba9e41020a3b73b57f97021f3a7b569dd33140eb  infra/production/redis/redis-safety-contract.json
b83ae8335633332430fcd52bc43045fa6c479ff8a4a5da696715c16e60da1da8  infra/production/redis/redis-safety-fixtures.json
2a4240b2def8fd5ca341695ad60641d37d7157a4ee81f74bca9eb1e660486733  scripts/verify-redis-safety.mjs
6ccae178fefbe4d42a879ff998f5226360c0e19504455a5d070d3977cdb50e07  infra/production/secrets/secret-rotation-contract.json
6fc56fe1c9386bc8d36beb4da151e0036e9416f0850d681882fd7c1a7e3397a8  infra/production/secrets/secret-rotation-evidence.template.json
5c994889ee9f4a5bdb4cd9c0d5340bac867f3aa148f69fe8630b49057c570667  infra/production/secrets/secret-rotation-fixtures.json
6e6039b4c57051111a42ddb9d5aafc054a7ec969df95febc07e03299944fbd95  scripts/verify-secret-rotation.mjs
```

## NOT RUN / release inputs required

- A selected provider's private Redis topology, primary/replica health,
  replication-loss, restart, automatic failover, MOVED, reservation-window,
  safe-state, and quarantine evidence.
- A selected secret manager's actual workload identity/resource policy,
  current/previous version read, verified rollout, revocation, and
  non-secret-value telemetry evidence.
- Any account, credential, secret version, rotation/revocation, outage drill,
  or provider inspection. These require separate operational authority and a
  safe non-live target.

## Task-audit boundary

After this task-local transition, the exact task audit reports
`TASK.md=agent_review` versus `INDEX.md=ready`. `workspace/tasks/INDEX.md` and
shared status are deliberately outside this task's assigned ownership. This is
not recorded as a passing global audit; the coordinator must synchronize those
shared files before a global audit can pass.
