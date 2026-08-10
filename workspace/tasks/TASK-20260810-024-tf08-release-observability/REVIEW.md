# TASK-20260810-024 Review — TF-08 release and observability evidence

- Reviewer: Reviewer
- Reviewed: 2026-08-10 (Asia/Seoul)
- Status: Approved — non-live fail-closed aggregation boundary only
- Scope: `TF08-REL-MAJ-02` resolution only — task-local resolution/evidence,
  release verifier, release workflow, and deterministic verifier tests.

## Final counts

- Blocker: 0
- Major: 0
- Minor: 0
- Suggestion: 0

## Resolution verified

`TF08-REL-MAJ-01/02` is resolved for this task's offline non-live gate. The
normal verifier has no release-ready success path: after rejecting template or
`NOT_RUN` input as applicable, every asserted execution is rejected with
`EXTERNAL_ATTESTATION_VERIFIER_NOT_CONFIGURED`. Thus a caller cannot turn
self-authored producer, workflow, run, authorization, provenance, measurement,
or artifact strings into a release-ready PASS.

The required external integration is deliberately blocked rather than
fabricated. `REVIEW_RESOLUTION.md` and the verifier require a separately owned
provider-authenticated immutable-attestation verifier before any future
release-ready success path may exist. That integration must authenticate issuer
and signature plus repository/commit, protected workflow/run, authorized
isolated non-live target, and evidence artifact identities. It is outside this
task and remains a release-readiness prerequisite.

## Independent verification

- Exact task audit: `OK ... status=agent_review`.
- Template structural mode passed only with language explicitly stating it is
  ineligible for release readiness. Normal validation of the same template
  failed nonzero: `TEMPLATE evidence is not release-ready evidence`.
- `node --test tests/performance/load-release-evidence-verifier.test.mjs`:
  6/6 passed, including template, missing-gate, `NOT_RUN`, self-attested
  complete, and arbitrary producer/workflow/run/provenance cases.
- Independently created an all-fields-complete self-authored execution
  manifest with arbitrary `AUTHORIZED_ISOLATED_NON_LIVE_CI` producer,
  workflow/run, authorization, provenance, artifact, and measured-result
  fields. Normal verification failed nonzero with
  `EXTERNAL_ATTESTATION_VERIFIER_NOT_CONFIGURED`.
- Independently changed one otherwise complete gate to `NOT_RUN`; normal
  verification failed nonzero with `requiredGates[2] is NOT RUN`.
- Static control-flow inspection confirms the only verifier `PASS` output is
  behind `--check-template`; normal mode has no success return or output.
  The workflow invokes normal mode only, so its default template cannot
  authorize a release.
- Scoped `git diff --check` passed. Verifier/tests use only local filesystem
  and process operations; no deployment, provider/cloud, load-generator,
  alerting, credential, or network call/mutation occurred. The workflow's
  checkout is source retrieval only and contains no deployment/provider step.

## Approval boundary

Under DEC-012, Blocker 0 / Major 0 approves TASK-024's non-live fail-closed
aggregation boundary. This approval does **not** approve a release, a cloud
deployment, executed operational evidence, or the external authenticated
attestation integration; TF-08 release readiness stays blocked until that
separately authorized integration and its evidence are implemented and
reviewed.
