# PostgreSQL consumer gate

## Finding

The Reviewer-approved TF-02 baseline (`0001`/`0002`) lacks
`auth_sessions`, `oidc_login_transactions`, `internal_role_grants`, and
application-role UPDATE grants for `feedback` and `reports`. TASK-012 does not
own migrations and did not alter them.

TASK-015 now proposes `0003_tf02b_auth_schema_grants.sql`. TF-04's compiled SQL
adapter was reconciled to that exact proposal:

- `internal_role_grants(user_id, grant_version, roles[])` is the only role source;
- session rows store only hashed session/CSRF IDs plus TTL/revoke/rotate facts;
- OIDC state/nonce are hashed, callback consumption is conditional and one-time;
- the application role receives only the approved mutable columns.

The static readiness test intentionally proves both boundaries: `0001`/`0002`
remain `ready:false` with the exact five gaps, while `0001`~`0003` are
`ready:true` for the adapter contract.

## Gate

TASK-015 is still `agent_review`. Therefore TASK-012 does not claim a live
PostgreSQL session/feedback/report PASS yet. It may consume the schema only after
Reviewer Blocker/Major 0 and the required exact PostgreSQL 18.4 forward/replay/ACL
check. Local Docker/Podman/`psql` runtime is unavailable, so dynamic evidence is
`NOT RUN`, not PASS.

No endpoint/DTO/permission meaning, shared contract/domain, migration, rollback,
CI or retention policy was changed here.
