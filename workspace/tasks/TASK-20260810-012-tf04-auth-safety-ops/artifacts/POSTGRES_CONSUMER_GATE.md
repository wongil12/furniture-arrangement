# PostgreSQL consumer gate

TASK-015 is Reviewer-approved and `done`. TF-04 now has production adapters and composition for the approved `0001`~`0003` schema and roles:

- auth sessions/OIDC/internal grants;
- Feedback status/event/idempotency;
- withdrawal/takedown/report/report-status/audit/challenge-claim/idempotency;
- moderator/auditor operations reads;
- `furniture_app` transaction role and `furniture_auditor` restricted audit-read role.

`verifyTf04PostgresConsumer(pool)` is the dynamic fail-closed entrypoint. It accepts only PostgreSQL `server_version_num=180004`, effective role `furniture_app`, all required relations, and the TASK-015 Feedback/Report column ACLs.

Local dynamic result: **NOT RUN**. Docker, Podman and `psql` are unavailable. This artifact does not substitute static SQL markers or fake-client transaction tests for a live PostgreSQL PASS. TASK-012 does not own `.github/workflows/`; the existing required PostgreSQL CI owner must invoke this entrypoint before checking the live acceptance item.
