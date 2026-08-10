#!/usr/bin/env node
/**
 * Deterministically validates the non-live TF-08 edge templates and rejects
 * unsafe proxy inputs. It makes no network calls and changes no cloud state.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isIP } from "node:net";

const root = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
if (args.length !== 0 && (args.length !== 2 || args[0] !== "--edge-dir")) {
  throw new Error("usage: node scripts/verify-proxy-contract.mjs [--edge-dir <directory>]");
}
const edge = args.length === 0 ? resolve(root, "infra/production/edge") : resolve(args[1]);
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const policy = readJson(resolve(edge, "edge-policy.json"));
const trust = readJson(resolve(edge, "trusted-viewer-address-policy.json"));
const fixtures = readJson(resolve(edge, "proxy-request-fixtures.json"));
const failures = [];
const requiredOrigins = ["api", "postgresql", "redis", "staticWeb"];
const rawIpTelemetryControls = [
  "albAccessLogs",
  "applicationRequestLogRawIpFields",
  "cloudFrontRealtimeLogs",
  "cloudFrontStandardLogs",
  "metricOrTraceRawIpLabels",
  "wafSampling",
  "wafTrafficLogs"
];
const canonicalHeaderProvenance = {
  enforcementPoint: "edge-origin-request-policy",
  viewerSuppliedCanonicalHeader: "remove",
  generatedCanonicalHeader: "inject-overwrite",
  originForwarding: "generated-value-only",
  orderedActions: [
    "remove-viewer-supplied-canonical-header",
    "inject-cloudfront-generated-canonical-header",
    "forward-generated-canonical-header-only"
  ]
};

function require(condition, message) {
  if (!condition) failures.push(message);
}

function headerValues(headers, name) {
  return headers
    .filter(([candidate]) => candidate.toLowerCase() === name.toLowerCase())
    .map(([, value]) => value);
}

function validAddressPort(value) {
  if (typeof value !== "string" || value !== value.trim()) return false;
  const delimiter = value.lastIndexOf(":");
  if (delimiter <= 0 || delimiter === value.length - 1) return false;
  const address = value.slice(0, delimiter);
  const port = value.slice(delimiter + 1);
  return isIP(address) !== 0 && /^(?:[1-9][0-9]{0,4})$/.test(port) && Number(port) <= 65535;
}

function accepts(fixture) {
  if (fixture.policyVersion !== trust.policyVersion) return false;
  if (fixture.canonicalHeaderProvenance !== trust.requiredOriginProvenance) return false;
  if (fixture.peer?.kind !== trust.requiredPeer.kind) return false;
  if (fixture.peer?.authenticatedVia !== trust.requiredPeer.authenticatedVia) return false;
  if (trust.rejectIfPresent.some((name) => headerValues(fixture.headers, name).length > 0)) return false;
  const canonical = headerValues(fixture.headers, trust.canonicalHeader);
  return canonical.length === 1 && validAddressPort(canonical[0]);
}

require(policy.schemaVersion === trust.schemaVersion, "edge and trust policy schema versions must match");
require(policy.sameOrigin.viewerTls === "redirect-http-to-https", "viewer TLS must redirect HTTP to HTTPS");
require(policy.sameOrigin.originTls === "https-only", "edge-to-origin traffic must be HTTPS-only");
require(policy.sameOrigin.apiPathPattern === "/api/*", "API must remain under the same-origin /api/* behavior");
require(policy.sameOrigin.publicApiHostname === null, "a browser-visible API hostname is forbidden");
require(policy.sameOrigin.corsAtEdge === "disabled", "edge CORS must be disabled for same-origin P0");
require(policy.sameOrigin.authenticatedOrSafetyResponseCaching === "disabled", "authenticated and safety responses must not be edge-cached");
require(JSON.stringify(Object.keys(policy.origins).sort()) === JSON.stringify(requiredOrigins), "all and only static Web, API, PostgreSQL, and Redis origins must be declared");
for (const [name, origin] of Object.entries(policy.origins)) {
  require(origin.private === true && origin.publicEndpoint === false, `${name} must stay private with no public endpoint`);
}
require(policy.origins.api.kind === "private-alb", "API origin must be a private ALB");
require(policy.origins.api.acceptedSource === "cloudfront-vpc-origin-service-managed-security-group", "private ALB may accept only the CloudFront VPC-origin mechanism");
require(policy.origins.api.targetNetwork === "private-subnets", "API targets must stay in private subnets");
require(JSON.stringify(policy.originRequest.forwardedHeaders) === JSON.stringify([trust.canonicalHeader]), "only the generated canonical address header may reach the API origin");
require(JSON.stringify(policy.originRequest.canonicalHeaderProvenance) === JSON.stringify(canonicalHeaderProvenance), "edge origin request must remove a viewer canonical header, inject/overwrite the generated header, then forward the generated value only");
require(JSON.stringify(policy.originRequest.forbiddenForwardedHeaders) === JSON.stringify(trust.rejectIfPresent), "all client forwarding headers must be forbidden at the origin request policy");
require(JSON.stringify(Object.keys(policy.p0RawIpCapableTelemetry).sort()) === JSON.stringify(rawIpTelemetryControls), "all and only required P0 raw-IP telemetry controls must be declared");
for (const control of rawIpTelemetryControls) {
  const enabled = policy.p0RawIpCapableTelemetry[control];
  require(enabled === false, `${control} must be disabled in P0 because it is raw-IP-capable`);
}
require(trust.canonicalHeader === "CloudFront-Viewer-Address", "CloudFront-generated viewer address must be canonical");
require(trust.requiredOriginProvenance === "cloudfront-generated-after-viewer-removal", "canonical address must prove edge-generated provenance after viewer-header removal");
require(trust.anonymousSafetyFailure.httpStatus === 503, "unsafe anonymous address input must fail closed with HTTP 503");
require(trust.canonicalization.ignoreClientForwardingHeaders === true, "client forwarding headers must not be canonicalized");

for (const fixture of fixtures) {
  const actual = accepts(fixture) ? "accept" : "reject";
  require(actual === fixture.expected, `${fixture.id}: expected ${fixture.expected}, got ${actual}`);
}

if (failures.length > 0) {
  for (const failure of failures) process.stderr.write(`FAIL ${failure}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`PASS TF-08 edge contract: ${fixtures.length} proxy fixtures, edge remove/overwrite/inject provenance enforced, ${Object.keys(policy.p0RawIpCapableTelemetry).length} raw-IP telemetry controls disabled; no network or cloud calls made.\n`);
}
