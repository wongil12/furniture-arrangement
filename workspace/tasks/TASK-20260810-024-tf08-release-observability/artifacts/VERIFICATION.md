# TF-08 release and observability deterministic verification

- Recorded: 2026-08-10 (Asia/Seoul)
- Scope: local file validation only. No deployment, provider, load generator,
  alerting/on-call system, credential, network request, or cloud mutation was
  attempted.

## Evidence aggregation boundary

`release-evidence.template.json` is deliberately an `evidenceState: TEMPLATE`
record. It lists the five required gates—TF-07 browser/accessibility, TF-08
edge/proxy/privacy, recovery/migration, load, and observability—but every gate
is `NOT_RUN`. Its load result fields, target/profile/window, alert reference,
raw-IP telemetry verification, and all owner values are unbound. It cannot be
used as release-ready evidence.

The normal verifier has **no release-ready PASS path** in this offline
repository. `TEMPLATE` and `NOT_RUN` remain explicit rejections; every other
asserted execution, including one with arbitrary evidence hashes or
producer/workflow/run/provenance strings, exits nonzero with
`EXTERNAL_ATTESTATION_VERIFIER_NOT_CONFIGURED`.

This is a deliberate release gate, not an incomplete success claim. A separate
authorized integration must authenticate a provider-issued immutable attestation
by validating its issuer/signature, repository and commit, protected workflow
and run, isolated-non-live target authorization, and evidence artifact identity
and digest. Until an actual verifier performs those validations, an offline
manifest cannot prove execution and must never authorize release readiness.

## Reproducible commands and results

```sh
node scripts/verify-release-evidence.mjs \
  --manifest workspace/tasks/TASK-20260810-024-tf08-release-observability/artifacts/release-evidence.template.json \
  --check-template
node scripts/verify-release-evidence.mjs \
  --manifest workspace/tasks/TASK-20260810-024-tf08-release-observability/artifacts/release-evidence.template.json
node --test tests/performance/load-release-evidence-verifier.test.mjs
git diff --check -- .github/workflows/release-evidence-aggregation.yml scripts/verify-release-evidence.mjs tests/performance/load-release-evidence-verifier.test.mjs workspace/tasks/TASK-20260810-024-tf08-release-observability
```

Expected results: the template structural check passes; normal aggregation
fails because a template is not release-ready evidence; the Node test suite
proves missing gates, `NOT_RUN`, invented template measurements, and fully
shaped self-authored execution/provenance records fail closed.

Result on this workstation: Node `v22.22.0`; template check `PASS`; normal
template aggregation exited nonzero with `TEMPLATE evidence is not release-ready
evidence` as required; Node test runner `6/6 PASS`; workflow YAML parsing and
scoped `git diff --check` passed. Node 22 is used only for deterministic local
syntax/unit evidence and does not replace the repository's separate Node 24
production-build gate.

## Task-audit boundary

The exact task audit before this resubmission reported `changes_requested` in
both the task and INDEX. This task now moves its owned `TASK.md` to
`agent_review`; `workspace/tasks/INDEX.md` and shared status are outside this
task's assigned ownership, so any resulting coordinator-state mismatch is
recorded rather than hidden. The coordinating owner must synchronize them
before the repository-wide audit can pass.

## NOT RUN / operational inputs required

- A selected isolated non-live target, release reference, and evidence hashes.
- A measured load profile/window and its actual request, error, latency, and
  concurrency observations.
- Alert and escalation owners plus a provider-inspected alert configuration.
- A provider-inspected confirmation that raw-IP-capable P0 telemetry remains
  disabled under DEC-015.
- **An externally authenticated attestation verifier** configured by its
  separately authorized owner. It must verify immutable issuer/signature,
  repository/commit, protected workflow/run, isolated target authorization, and
  evidence identities before it can create any release-ready PASS path.

These inputs need operational authorization and are not supplied or inferred by
this repository template. The workflow is intentionally a manual/reusable
release gate: with the default template it fails closed and cannot authorize a
release.
