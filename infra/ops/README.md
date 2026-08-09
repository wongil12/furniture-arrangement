# TF-04 operations adapter boundary

This directory records the deploy-time contract consumed by the auth and safety
modules. It contains no provider account, region, topology, credential, CIDR or
secret value; those remain blocked on TF-08 approval.

## Required injected configuration

- same-origin public origin and an exact OIDC redirect URI;
- allowlisted OIDC/challenge issuer and audience values;
- trusted proxy CIDRs with one sanitized `X-Forwarded-For` rule;
- PostgreSQL connection identity, Redis-compatible rate-store endpoint, and
  secret-manager references for the daily HMAC master;
- internal role-grant source version.

Startup must fail closed if a configured CIDR is malformed or if the anonymous
report path has no trusted-proxy/key-rotation configuration. OIDC/JWKS failure
isolates login or anonymous report; rate-store failure isolates only new
Comment/Proposal/Report commands; session/DB failure returns 503 for
authenticated commands while a request with no session on a public GET bypasses
session lookup.

## Logging boundary

The edge/application access log must omit `$remote_addr`, forwarded headers,
cookies, Authorization, CSRF/session/challenge tokens, request bodies and URL
query strings containing user content. The application safe fields are
`requestId`, route template, operation, safe error code, status, latency,
actor/target type and policy version. Marker values are rate-store keys only,
never log fields or metric labels.

## Cleanup boundary

OQ-05 is unresolved. There is intentionally no Audit/Report cleanup job,
schedule, feature flag or time-based delete command here. Only idempotency,
challenge claim and HMAC quota markers may expire at their approved technical
window. Enabling destructive retention requires a new accepted decision and a
separate migration/rollback review.

## Required runbooks before public beta

OIDC redirect/key rotation, challenge issuer outage, trusted proxy CIDR change,
HMAC rotation, rate-store outage, cache purge, moderator grant/revocation and
PostgreSQL backup/restore remain TF-08 operational evidence.
