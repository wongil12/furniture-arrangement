# TASK-006 R2 review resolution

- Owner: Backend Developer
- Date: 2026-08-09
- Input: `REVIEW.md` verdict Changes requested, Blocker 0 / Major 2
- Output state: Ready for Reviewer re-review

## TF01-MAJ-01 — Resolved in R2

- Chrome now fetches the Windows Stable history without a pinned milestone.
  Edge uses the complete enterprise Stable Windows x64 history. Firefox derives
  both lines from the complete stability history and independently cross-checks
  its current-channel value. Safari derives the first two Version 26 release
  notes from Apple's ordered collection.
- Chrome, Edge, and Firefox group the official records into distinct major
  lines, select the two newest majors and their newest numeric patches, require
  `currentMajor > previousMajor` and `currentMajor = previousMajor + 1`, then
  compare the exact pair with checked-in pins. Safari requires an adjacent,
  descending minor pair.
- Source type/schema, empty histories, fewer than two lines, duplicate records
  or versions, milestone/version disagreement, non-adjacent ordering, and pin
  mismatch all terminate the required check.
- Built-in negative fixtures prove rejection for a newly appeared major with
  stale pins, reversed pins, previous mismatch, duplicate pair, and malformed or
  empty source values.
- Each `curl` retains a 5-second connect and 20-second transfer limit; the whole
  CI call remains bounded to 90 seconds.
- Actual source run PASS:

```text
BROWSER_SOURCE_DRIFT_OK
chrome=151.0.7922.109,150.0.7871.189
edge=151.0.4129.72,150.0.4078.110
firefox=153.0.3,152.0.6
safari=26.6,26.5
```

The local macOS host lacks GNU `timeout`, so the final R2 run completed in 1.92
seconds under a Perl 90-second alarm. GitHub Ubuntu uses the configured GNU
`timeout` wrapper.

## TF01-MAJ-02 — Resolved in R2 at scaffold evidence boundary

- Renamed the dynamic job to stable check name `Local services required check`.
- Increased the whole-job bound from 8 to 15 minutes and bounded checkout to 2
  minutes.
- Added explicit bounds: Compose config 30s, service image pull 90s, Nginx image
  pull 90s, `nginx -t` 90s, Compose up 90s with inner health wait 75s, status
  30s, cleanup 60s with inner stop timeout 30s.
- Status and cleanup use `${{ always() }}`, so cleanup remains the finally path
  after parse, pull, syntax, or health failure.
- Added `TF-01 required gate`, which runs with `always()` and succeeds only when
  workspace config, browser drift, and dynamic local-services jobs all succeeded.

Worst-case arithmetic is explicit in `TF-01_VERIFICATION.md`: 900-second job
cap − 120-second checkout − 480-second command bounds − 70-second kill grace −
60-second runner/transition reserve = **170 seconds final slack**. Before the
final path, at least 280 seconds remain; after status and its kill grace,
cleanup begins with at least **240 seconds**, while it needs at most 70 seconds.

The current host still has no Docker runtime and no dynamic PASS is claimed.
For this scaffold review, the evidence is the parsed timeout/cleanup/required
dependency graph. Branch protection must require
`CI Foundation / TF-01 required gate`; an actual PostgreSQL/Redis healthy and
Nginx syntax PASS is thereby required in CI before merge/downstream progression.

## Regression verification

- Frozen offline install PASS in 216 ms; root TypeScript PASS; five-package,
  ten-task Turbo dry graph PASS.
- Browser script syntax, JSON/YAML parsing, static required dependency graph,
  timeout/always cleanup assertions, and SPA exclusions PASS.
- Full owned-file hash table was refreshed for the two R2-modified CI files.
- All TASK-005 manifests, `.npmrc`, and lockfile hashes remain identical.

## Preserved boundaries

- TASK-005 manifests, `.npmrc`, and `pnpm-lock.yaml` remain unchanged.
- No product source, migration, API/schema/authorization contract, provider
  account, or secret changed.
- Docker/PostgreSQL/Redis/Nginx are still unavailable on this host. Dynamic
  health, syntax, failure-injection, and cleanup execution are **NOT RUN**, not
  represented as PASS; the terminal required CI gate enforces actual success.
