# TF-08 Redis safety evidence

This directory contains deterministic, **non-live** contracts only. It does
not create, contact, configure, restart, fail over, or authenticate to Redis,
AWS, another cloud provider, PostgreSQL, or a secret store.

`redis-safety-contract.json` is a `TEMPLATE`, not provider proof. It records
the DEC-015 boundary: Redis is a rate-reservation dependency only; PostgreSQL
retains product truth, audit, and idempotency. New Comment, Proposal, and
Report commands fail closed with `503 SAFETY_DEPENDENCY_UNAVAILABLE` when a
reservation cannot be known safe. A matching stored idempotency replay does
not make a second reservation and may return its already-recorded result during
a Redis outage.

`redis-safety-fixtures.json` is an in-repository, static decision table. It
includes healthy, unavailable, state-loss, restart/failover, malformed-key,
cross-slot, and outage/replay paths. It is not a Redis integration test.

Run the read-only verifier from the repository root:

```sh
node scripts/verify-redis-safety.mjs
```

The verifier rejects a changed failure status, an unsafe state-loss reopen,
missing/cross-slot/malformed hash tags, unsafe replay reservation, or an
incorrect fixture outcome. Provider configuration, actual replication loss,
MOVED responses, failover, reservation-window duration, and recorded
safe-state/quarantine evidence remain required release inputs outside this
repository template.
