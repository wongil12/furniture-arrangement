# TASK-009 review resolution

- Owner: Backend Developer
- Date: 2026-08-09
- Input: `REVIEW.md`, Blocker 0 / Major 1
- Decision: DEC-013 Accepted temporary single-writer handoff
- Output state: Ready for Reviewer re-review

## TF09B-MAJ-01 — Resolved

Only the `pnpm-workspace.yaml` `allowBuilds` map changed during remediation:

- `esbuild: true`
- `protobufjs: false`
- `ssh2: false`
- `cpu-features: false`

The allow decision is limited to the direct `esbuild@0.28.2` binary preparation
required by the contracts bundle audit. The three explicit deny decisions cover
nonessential Testcontainers transitives: warning-only protobuf postinstall,
optional SSH native crypto, and optional native CPU detection. There is no
wildcard or global script approval.

## Independent fresh-workspace verification

A separate temporary workspace was populated with only the six manifests,
lockfile, approved workspace YAML and `.npmrc`; it began without `node_modules`.

```text
CI=true pnpm install --frozen-lockfile
Packages: +225
esbuild postinstall: Done
Done in 1.4s using pnpm v11.16.0

CI=true pnpm install --frozen-lockfile --offline
Already up to date
Done in 231ms using pnpm v11.16.0

Automatically ignored builds during installation:
  None
Explicitly ignored package builds:
  protobufjs
  ssh2
  cpu-features

esbuild --version
0.28.2
```

Both install commands were normal installs without `--ignore-scripts` and each
had a 60-second process alarm. Six-workspace discovery also passed in the fresh
workspace.

## Preserved boundary and ownership return

- Root/app/package manifests and `pnpm-lock.yaml` retain their pre-remediation
  hashes; lock hash remains
  `926c24b8c2f3a0de26e060a1403b562628a37dbe4250a60bef6af8a494c31121`.
- No TASK-007 source, migration, Turbo, CI, Compose, approved docs, `.npmrc`,
  provider setting or secret changed.
- Workspace YAML changed from `293b6121...3b5` to `f115eaaa...007` solely for
  the exact four-entry map; package globs and strict settings are unchanged.
- TASK-007 dependency-consuming verification remains paused until Reviewer
  records Blocker/Major 0 and TASK-009 completes.
- At that completion handoff, YAML ownership returns to TASK-006/TF-01. TASK-009
  and TASK-007 make no further workspace-policy edits.
