# TF08-REL-MAJ-01 and TF08-REL-MAJ-02 resolution

- Finding: normal aggregation accepted a self-asserted completed manifest
  without opening its claimed evidence, comparing digests, or binding it to an
  independent execution record.
- Resolution: `TF08-REL-MAJ-02` recognizes that a repository JSON path/hash or
  producer/workflow/run string cannot authenticate its author. The offline
  normal path therefore has no release-ready PASS branch: after it rejects
  template and `NOT_RUN` gates, it categorically reports
  `EXTERNAL_ATTESTATION_VERIFIER_NOT_CONFIGURED` for every asserted execution.
- Required blocked integration: a separately owned release/security workflow
  must configure a verifier for a provider-authenticated immutable attestation
  and validate its issuer/signature, repository and commit identity, protected
  workflow identity and run, isolated-non-live target authorization, and each
  evidence artifact identity/digest. Only that externally authenticated
  integration may add a release-ready success path; this offline task neither
  invents nor simulates it.
- Regression: `load-release-evidence-verifier.test.mjs` constructs fully shaped
  self-authored execution records, including arbitrary
  `AUTHORIZED_ISOLATED_NON_LIVE_CI` producer, workflow, run, authorization, and
  provenance values. Each normal verification fails with the missing external
  attestation-verifier gate. Tests perform only local temporary-file I/O and
  invoke no cloud, provider, load-generator, alerting, or network operation.
- Boundary: the current repository still contains only the `TEMPLATE` manifest.
  It has null artifact/provenance fields and normal aggregation remains
  ineligible by design. No execution provenance, measurement, or release result
  is created or claimed by this remediation.
