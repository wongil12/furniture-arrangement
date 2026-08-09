# TF-02 verification

- Task: `TASK-20260807-007-domain-contract-migrations`
- Owner: Backend Developer
- Date: 2026-08-09
- Status: Implementation complete; ready for Reviewer

## Outcome

TF-02 now provides browser-safe domain and DTO entrypoints, server/test
entrypoints, deterministic Geometry v1 fixtures and hashing, generated OpenAPI,
versioned PostgreSQL migrations, and a checksum-ledger/advisory-lock migration
runner. No manifest, lockfile, approved `docs/`, Figma, provider, or secret was
changed.

Published layouts are immutable `layout_snapshots`; proposals reference the
original `(post_id, base_layout_snapshot_id)` and contain placement rows keyed
to the original SnapshotFurniture. Proposal creation never updates the original
Snapshot or its children.

## Contract and domain evidence

| Contract | Result | Evidence |
|---|---|---|
| browser/server/test boundaries | PASS | package builds plus browser bundle audit: 249 inputs, 256,357 bytes; forbidden Node/API/DB/test imports absent |
| runtime DTO/version/safe integer | PASS | contracts tests 5/5; VER-01 accepts v1, VER-02/03 reject kind/version, VER-04 returns a safe failure, unsafe integer/malformed UTC/oversize furniture reject |
| GEO-V1-01~19 and FR-03 | PASS | all 19 fixture IDs execute; domain suite 23/23 includes stable geometry plus 10,000/10,001/15,000 mm furniture boundaries |
| property boundary | PASS | 10,000 deterministic valid plus 1 mm invalid rectangle pairs, seed `20260809` |
| HASH-01~04 | PASS | key order, trimmed text, semantic version/content/array order, and non-normalized Unicode assertions |
| OpenAPI generation/diff | PASS | generated source and checked-in artifact match byte-for-byte |

Fixture source SHA-256 is
`84be72c6196db33c9a466b6b2fc3881980b0f51909ea91c6205cf1e7403e6e98`.
The canonical expected issue/conflict projection checksum is
`6e88ee03f5353cb2dabe9fffa5d5a608a12cacd3a8626a35f64a6b6cb4cfe637`.
Arrays remain order-sensitive and Unicode code points are not NFC/NFD-normalized.

VER-05/06 are covered by deterministic v1 hash behavior and explicit version
hash differences. VER-07~10 require repository, renderer, and route surfaces
owned by TF-03/04 and are handed forward rather than represented as local PASS.

## Migration and authorization evidence

Static DB contract tests are 6/6 PASS and verify:

- composite physical FKs from Proposal to Post/Snapshot/Feedback and from
  placements to original SnapshotFurniture;
- exactly-one target/reporter XOR checks, revision/event unique constraints,
  partial target indexes, and nullable unresolved retention-policy columns;
- immutable Snapshot children, placements, and audit/event triggers;
- deferred Feedback subtype, Proposal complete-set, ACTIONED Report audit, and
  ModerationTakedown audit same-target guards;
- application-role denial of migration-ledger access, immutable UPDATE/DELETE,
  and restricted `reason_note` reads; only the auditor receives the restricted
  projection.
- the integration path consumes the exact digest-pinned PostgreSQL 18.4
  Bookworm reference from the approved Compose file, and Snapshot furniture
  width/depth both use `BETWEEN 100 AND 10000`.

The runner acquires a stable PostgreSQL advisory lock, creates a checksum/DDL
policy ledger, fails on unknown or drifted applied migrations, defaults to
transactional DDL, requires explicit opt-in for non-transactional DDL, applies
positive safe-integer lock/statement timeouts, and is replay-safe. Production
down SQL that destroys immutable Snapshot/audit/event data is rejected.

Migration source SHA-256 values at handoff:

| Migration | SHA-256 |
|---|---|
| `0001_tf02_schema.sql` | `5b3c2e9f35a97d73f93d4e0c4e76ddfe9d43a0dbb219e0fc3f90bfa8cec8209e` |
| `0002_tf02_guards.sql` | `46ec4b87d867d9a6b4132b6853bd48166c3209032a58edb7a54d6d71f8a0bee6` |

MIG-02/08/10/11 have direct static evidence. MIG-01/03/04 have an executable
Testcontainers path reads exact `postgres:18.4-bookworm@sha256:882236b8…fa382`
from the approved Compose source, applies and replays migrations, exercises
XOR/deferred/immutable/restricted-role rejection, and checks auditor access.
MIG-05~09 compatibility/restore proof remains shared with TF-08 as assigned by
the approved implementation map.

## Commands and results

All listed package verification commands were bounded by a 60-second alarm.

| Command | Result |
|---|---|
| domain typecheck | PASS |
| domain build | PASS |
| domain Vitest | PASS — 1 file, 23 tests |
| contracts typecheck | PASS |
| contracts build | PASS |
| contracts Vitest | PASS — 1 file, 5 tests |
| API DB typecheck | PASS |
| API DB static Vitest | PASS — 2 files, 6 tests |
| OpenAPI diff | PASS |
| browser bundle audit | PASS |
| workflow YAML and required dependency graph | PASS — bounded TF-02 job is a dependency of the existing terminal `TF-01 required gate` |
| frozen dependency reconciliation | PASS; lock hash unchanged at `926c24b8c2f3a0de26e060a1403b562628a37dbe4250a60bef6af8a494c31121` |
| PostgreSQL/Testcontainers dynamic contract | NOT RUN — host has no `docker`, `podman`, `psql`, `postgres`, `colima`, or `nerdctl` executable |

The local dynamic result is deliberately not reported as PASS. The executable
source is `apps/api/src/db/postgres-contract.integration.ts`. CI compiles it,
runs it under a 180-second command bound in an 18-minute job, records the exact
image and success summary, and always reports/removes labeled containers. The
existing branch-protection terminal gate now fails unless this job succeeds.
Workflow SHA-256 is
`bf9c83642b793ece1541c95518d420062f62806a3332fe164934cdae9d014d80`.

## Downstream impact

- TF-03/04 consume domain/contracts exports and the migration runner; they must
  preserve immutable Snapshot derivation and execute VER-07~10 route/repository
  cases.
- TF-05/06 consume the browser DTO/domain exports and exact fixture/checksum.
- TF-08 owns Docker-backed migration/rollback/backup compatibility evidence.
- TF-10 must approve any missing `PUB-*`/`TX-*` catalog IDs before downstream
  acceptance or CI uses them.
- API/schema/authorization semantics were implemented from approved contracts;
  no new shared decision or approved contract change was introduced.
