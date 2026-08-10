# TF-08 edge/proxy/privacy review resolution

- Date: 2026-08-10 (Asia/Seoul)
- Owner: Backend Developer
- Finding: `TF08-MAJ-01`
- Status: Resolved for Reviewer re-review

## Correction

The edge origin-request contract now requires this exact, ordered provenance
boundary for `CloudFront-Viewer-Address`:

1. remove every viewer-supplied instance of the canonical header;
2. inject and overwrite it with the CloudFront-generated address value;
3. forward only that generated value to the private ALB/API path.

The verifier requires all three fields and their order, and accepted fixture
inputs additionally require provenance
`cloudfront-generated-after-viewer-removal`. A syntactically valid address from
a private-ALB peer alone is no longer sufficient. The new
`rejects-viewer-supplied-canonical-header-spoof-at-origin` fixture gives the
same-name viewer header `viewer-supplied` provenance and must reject it. As for
the pre-existing missing, duplicate, malformed, stale-policy, and untrusted-peer
cases, the declared anonymous-safety failure is HTTP 503.

## Verification

```text
$ node scripts/verify-proxy-contract.mjs
PASS TF-08 edge contract: 10 proxy fixtures, edge remove/overwrite/inject provenance enforced, 7 raw-IP telemetry controls disabled; no network or cloud calls made.

$ node scripts/verify-proxy-contract.mjs --edge-dir <isolated weakened copy>
FAIL edge origin request must remove a viewer canonical header, inject/overwrite the generated header, then forward the generated value only
PASS weakened provenance policy rejected
```

The isolated copy changed only `viewerSuppliedCanonicalHeader` from `remove` to
`pass-through`; the verifier exited nonzero as required. The copy was local and
deleted after the check. `node --check scripts/verify-proxy-contract.mjs` and
`git diff --check` also pass. No provider SDK, credential, network request,
account mutation, DNS/certificate action, or deployment was used.

## Reviewer completion condition

Confirm that the template's explicit removal/overwrite/injection boundary and
the viewer-supplied canonical-header negative fixture resolve `TF08-MAJ-01`,
then record the independent verdict in `REVIEW.md`.
