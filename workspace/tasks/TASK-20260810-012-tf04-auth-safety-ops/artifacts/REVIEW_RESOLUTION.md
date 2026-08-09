# Review resolution

| Finding | Resolution | Evidence |
|---|---|---|
| TF04-MAJ-01 | Resolved in code; live PG remains NOT RUN fail-closed | `feedback/postgres.ts`, `safety/postgres.ts`, `ops/postgres.ts`, `ops/composition.ts`, atomic rollback and PG transaction tests |
| TF04-MAJ-02 | Resolved | conditional session confirmation/rotation SQL and idle/revoke race tests |
| TF04-MAJ-03 | Resolved | typed challenge outage and invalid-signature/no-quota test |
| TF04-MAJ-04 | Resolved in TASK-012 scope; TASK-011 consumer connection handed off | exact SAFE-08/12/13/16, PROXY-16, OBS-08 tests and `TASK011_QUOTA_HANDOFF.md` |
| TF04-MIN-01 | Resolved | 4 files / 37 regression; TASK-015 done |

Reviewer note: exact PostgreSQL 18.4 is deliberately `NOT RUN`, not PASS. CI wiring is outside TASK-012 ownership.
