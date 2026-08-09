# TASK-007 Reviewer Major resolution

- Owner: Backend Developer
- Date: 2026-08-09
- Findings: `TF02-MAJ-01~03`
- Status: Ready for Reviewer re-review

## TF02-MAJ-01 — required dynamic PostgreSQL contract

Added `TF-02 PostgreSQL contract required check` to the existing foundation
workflow. It installs from the frozen lockfile, compiles the integration
executable, runs it with a 180-second process bound, and always reports/removes
labeled containers. The 18-minute job has bounded checkout/setup/install/
compile/run/cleanup steps. Its worst explicit bounds are 810 seconds; reserving
60 seconds for transitions leaves 210 seconds within the 1,080-second job cap.

The existing `TF-01 required gate` name and branch-protection target are
preserved. Its `needs` and result assertions now include the TF-02 dynamic job,
so the already-required terminal check cannot pass without actual migration,
replay, constraint, deferred-trigger, immutable-role, restricted-column, and
auditor checks succeeding.

Workflow ownership was the only cross-task collision. TASK-007 temporarily
assigns this file to the Backend single writer for the new TF-02 job and terminal
dependency only; every TF-01 job, pin, timeout, and check name was preserved.
After Reviewer approval ownership returns to the TF-01 foundation.

Local dynamic execution remains `NOT RUN` because this host has no container or
PostgreSQL runtime. No dynamic PASS is claimed; the required CI configuration is
the remediation evidence until a CI run ID exists.

## TF02-MAJ-02 — exact approved PostgreSQL image

Removed floating `postgres:17-alpine`. The integration executable now reads the
PostgreSQL image directly from `infra/compose/compose.yml`, validates it as
digest-pinned PostgreSQL 18.4 Bookworm, and logs the full reference. Static test
asserts the exact approved value:

`postgres:18.4-bookworm@sha256:882236b897e39051d2368c5ccc6cda944904723506b2dfc97f2a8f5bc9afa382`

This keeps Compose as the single runtime pin source rather than duplicating an
independently mutable image constant.

## TF02-MAJ-03 — FR-03 furniture maximum

Added the 10,000 mm maximum to all three enforcement layers:

- domain validation: each furniture width/depth must be 100~10,000 mm;
- TypeBox runtime DTO: `FurnitureDimensionMm` has min 100/max 10,000;
- Snapshot SQL: width/depth both use `CHECK(... BETWEEN 100 AND 10000)`.

Boundary tests prove 10,000 mm accepts while 10,001 and 15,000 mm reject. The
built-artifact reproducer returns `true/true`, `false/false`, `false/false` for
domain publishability/decoder success respectively. Dynamic PostgreSQL CI also
attempts 10,001 and 15,000 mm Snapshot inserts and requires check-constraint
rejection.

## Final verification

| Check | Result |
|---|---|
| domain typecheck/build/test | PASS — 23/23 |
| contracts typecheck/build/test | PASS — 5/5 |
| API DB typecheck/static test | PASS — 6/6 |
| integration executable compilation | PASS |
| OpenAPI generated diff | PASS |
| browser bundle boundary | PASS — 249 inputs, 256,357 bytes |
| workflow YAML/required dependency/timeout/action-pin assertions | PASS |
| dynamic PostgreSQL local execution | NOT RUN — host runtime absent; required CI gate configured |
| manifest/lockfile/workspace policy diff | none; lock hash remains `926c24b8c2f3a0de26e060a1403b562628a37dbe4250a60bef6af8a494c31121` |

Reviewer completion condition: confirm all three Major findings resolved and
the required CI boundary acceptable, then record Blocker/Major 0 before any
downstream task consumes TF-02.
