# TASK-20260810-024: TF-08 release and observability evidence

- Status: done
- Owner: Backend Developer
- Contributors: none
- Reviewer: Reviewer
- Created: 2026-08-10
- Updated: 2026-08-10
- Depends on: TASK-20260810-016, TASK-20260810-020, TASK-20260810-021, TASK-20260810-022
- Blocks: TF-08 release readiness
- Files owned by this task: `.github/workflows/release-*`, `tests/performance/load-*`, `scripts/verify-release-*`, this task folder

## Goal

Add non-live release aggregation and observability checks without claiming unexecuted cloud evidence.

## Scope

### Included

- Release evidence manifest, fail-closed required-gate aggregation, load-test template, redaction/alert ownership checks.

### Excluded

- Cloud deployment, alerts/on-call configuration, app source, manifests/lockfile, other performance recovery files, docs, Figma.

## Acceptance criteria

- [x] Missing/NOT RUN required release evidence prevents a release-ready pass.
- [x] Load and alert artifacts declare measurement/owner inputs rather than invent results.
- [x] No live deployment or external service mutation occurs.

## Completion record

- [x] Add a read-only release-evidence verifier with a template-only validation
  mode and a normal path that fails closed for every asserted execution until an
  externally authenticated attestation verifier is actually configured.
- [x] Add a manual/reusable GitHub workflow that invokes only the normal path;
  its default unbound template therefore cannot pass a release gate.
- [x] Add deterministic tests for template rejection, a missing required gate,
  `NOT_RUN`, and fabricated template measurements.

## Verification

- `node scripts/verify-release-evidence.mjs --manifest workspace/tasks/TASK-20260810-024-tf08-release-observability/artifacts/release-evidence.template.json --check-template` — PASS; this structural result is explicitly not release readiness.
- Normal verification of the same template — expected nonzero (`TEMPLATE evidence is not release-ready evidence`).
- `node --test tests/performance/load-release-evidence-verifier.test.mjs` — PASS (6/6), including an all-fields-complete self-authored producer/workflow/run/provenance record that cannot receive release-ready PASS.
- `git diff --check -- .github/workflows/release-evidence-aggregation.yml scripts/verify-release-evidence.mjs tests/performance/load-release-evidence-verifier.test.mjs workspace/tasks/TASK-20260810-024-tf08-release-observability` — PASS.

## Risks and open questions

- TASK-016's manual assistive-technology/browser-UI zoom evidence remains NOT RUN; TASK-021/022 provide approved static scaffolding only, not provider inspection or a measured recovery drill. The release aggregation accurately blocks on these unbound inputs.
- Load target/profile/window, alert/escalation ownership, and provider-inspected raw-IP telemetry verification need separate operational authorization and must not be supplied by this task.
- **Blocked release gate:** this repository has no configured external attestation verifier. A future integration must authenticate a provider-issued immutable attestation for the repository/commit, protected workflow/run, isolated non-live authorization, and evidence identities before any release-ready PASS can exist.

## Next action

- Reviewer independently verifies `TF08-REL-MAJ-02`'s categorical offline
  block and self-authored-provenance regression. External-attestation integration
  is a blocked release gate outside this task; no completed manifest can pass
  until it is separately implemented and authorized.
