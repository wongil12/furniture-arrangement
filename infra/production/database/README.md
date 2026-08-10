# TF-08 database recovery and migration evidence

This directory contains **non-live evidence inputs only**. It neither creates
cloud resources nor stores connection strings, credentials, backup identifiers,
or production data.

`recovery-migration-evidence.template.json` is deliberately not release
evidence. Its `evidenceState` is `TEMPLATE`; the normal verifier rejects it.
An operator must copy it outside the repository, replace every `null` measured
field with an isolated non-production restore result, and retain the executed
evidence in the approved secure operations record.

Run the deterministic, read-only checks from the repository root:

```sh
node scripts/verify-migration-recovery.mjs \
  --evidence /secure-operations/tf08-recovery-migration-evidence.json
```

The verifier reads only the supplied JSON and `infra/migrations/`. It does not
call AWS, PostgreSQL, Redis, a shell command, or the network. A normal run
accepts only `EXECUTED_ISOLATED_NON_LIVE` evidence and fails closed for a
template, a test fixture, missing measured RPO/RTO, an exhausted pool reserve,
an API/migration identity collision, a missing advisory-lock result, ledger
checksum drift, incomplete compatibility evidence, or unsafe rollback evidence.

The checked pool equation is:

```text
(apiReplicaCount * apiPoolMaxConnections) + adminReserveConnections
  + migrationReserveConnections < dbMaxConnections
```

`migrationRole` is a logical, separately provisioned one-shot identity. It
must never be the API runtime role. Actual role creation and grants remain out
of scope for this repository evidence task.
