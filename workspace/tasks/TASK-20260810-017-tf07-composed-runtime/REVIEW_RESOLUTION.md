# REVIEW resolution — TF07-MAJ-01

- Date: 2026-08-10
- Owner: Backend Developer
- Returned status: `agent_review`

## Resolved findings

| Finding | Resolution | Evidence |
| --- | --- | --- |
| `TF07-MAJ-01` | `tf07-lifecycle.mjs` installs idempotent SIGINT/SIGTERM listeners before spawning the bounded child. On first signal it forwards that signal to the child, uses a 5-second SIGKILL fallback only if needed, waits for child completion, then runs the existing Web/API close and OS temporary-directory removal finalizers. It exits 130 for SIGINT and 143 for SIGTERM only after those finalizers complete. Normal child success and nonzero-failure handling remains unchanged. | `node apps/api/src/server/tf07-signal-verification.mjs` — PASS, 24 assertions across SIGINT and SIGTERM. |
| Minor assertion total | TASK, handoff, and lifecycle artifact state the current base verifier count as 12. | `node apps/api/src/server/tf07-lifecycle.mjs --verify` — `TF-07 composed runtime: 12 assertions passed`. |

## Focused signal verification coverage

For each signal, the bounded verifier starts an independently spawned launcher with a harmless child, waits for all five emitted values and a successful API read, signals the launcher, then proves:

1. the child records the delivered signal;
2. the launcher exits normally (not by an unhandled signal) with 130/143;
3. the API and Web ports reject new connections;
4. the newly created `furniture-tf07-runtime-*` temporary compile directory is gone.

Browser/AT/viewport/zoom remains NOT RUN and remains TASK-016 scope.
