# Handoffs

## Backend Developer → Reviewer

- Requirement: DEC-015 and completed TF-07/08 evidence
- Status: Ready for review
- Changes and verification: Resolves `TF08-REL-MAJ-02` without fabricating trusted CI provenance. The normal verifier now has no offline release-ready PASS branch: `TEMPLATE` and `NOT_RUN` remain explicit failures, and every otherwise asserted execution fails with `EXTERNAL_ATTESTATION_VERIFIER_NOT_CONFIGURED`. The deterministic suite passes 6/6, including a fully shaped record carrying arbitrary producer/workflow/run/authorization/provenance strings that still cannot pass. `artifacts/REVIEW_RESOLUTION.md` and `VERIFICATION.md` record the exact blocked integration requirement.
- Constraints: The workflow remains manual/reusable but cannot authorize a release in this repository state. No provider issuer/signature, immutable workflow run, or external attestation verifier is configured or claimed. The verifier and tests use only local JSON/file/process operations; no cloud, load-generator, alert/on-call, credential, network, or deployment mutation occurs.
- Completion: Reviewer confirms all five mandatory gate IDs are exact; missing/`NOT_RUN`/template data fail closed; all asserted execution evidence is categorically blocked without a configured external-attestation verifier; and the blocked integration requires authenticated issuer/signature, repository/commit, protected workflow/run, isolated target authorization, and evidence identity validation. Any Blocker/Major returns this task to `changes_requested`; otherwise record approval under DEC-012.
