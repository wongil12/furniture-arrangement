# TF-08 secret identity and rotation evidence

These are deterministic, **non-live** policy and evidence templates. They do
not contain a secret value, secret locator, credential, token, password, key
material, account identifier, or endpoint, and they do not call a cloud secret
manager.

`secret-rotation-contract.json` separates the API runtime, one-shot migration
job, and CI identities. The API cannot read the migration credential, the
migration job cannot read runtime credentials, and CI has no production-secret
read access. Rotation requires `AWSCURRENT`/`AWSPREVIOUS` overlap, a verified
rollout, then old-material revocation. Failure to rotate the anonymous-IP HMAC
master fences the affected anonymous Report command with `503
SAFETY_DEPENDENCY_UNAVAILABLE`.

`secret-rotation-evidence.template.json` is intentionally unexecuted and must
not be represented as a provider proof. Copy it outside the repository for an
approved non-live operation and retain only non-secret references and results.

Run the read-only verifier from the repository root:

```sh
node scripts/verify-secret-rotation.mjs
```

The verifier checks identity separation, current/previous overlap and
revocation order, a no-secret-values template boundary, and static success and
failure fixtures. Provider identity policies, secret version access, rotation
telemetry, and revocation are release inputs that require separate operational
authorization.
