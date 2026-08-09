# Migration policy

Production migrations run once under a dedicated identity. The runner acquires
`pg_advisory_lock(hashtextextended('furniture-arrangement:migrations:v1',0))`, verifies SHA-256 against `schema_migrations`,
and executes transactional migrations with `lock_timeout=10s` and
`statement_timeout=60s`. A checksum mismatch is fatal. Files marked
`-- ddl-transaction: off` are reserved for operations such as `CREATE INDEX
CONCURRENTLY` and must contain no mixed transactional DDL.

Production down migration is intentionally absent: immutable snapshots, audit
and event data are preserved across application rollback. Expand/backfill/
validate/contract is required for later schema evolution. OQ-05 is unresolved,
so no Audit/Report retention cleanup is enabled.

`0003_tf02b_auth_schema_grants.sql` is an additive, transactional remediation.
An application rollback leaves its session/OIDC/internal-grant tables in place
and retains the narrower column grants; no destructive down migration is
provided. A later contract migration may revoke unused grants or remove empty
auth tables only after dependent application versions have drained and a
separate data-retention review has approved that operation.
