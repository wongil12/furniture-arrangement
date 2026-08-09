import { randomBytes } from "node:crypto";

const SENSITIVE_KEY = /(?:authorization|cookie|csrf|token|session|secret|password|challenge|raw.?ip|reason.?note|resolution.?note|details|body|description|comment|resource.?state|target.?state|visibility)/iu;
const MAX_DEPTH = 6;
const MAX_STRING_CODE_POINTS = 256;

export interface SafeLogEvent {
  readonly requestId: string;
  readonly routeTemplate: string;
  readonly operation: string;
  readonly status: number;
  readonly safeCode?: string;
  readonly latencyMs: number;
  readonly actorType: "ANONYMOUS" | "USER" | "MODERATOR" | "AUDITOR" | "SYSTEM";
  readonly targetType?: "POST" | "COMMENT" | "PROPOSAL" | "FEEDBACK" | "REPORT";
  readonly policyVersion: number;
  readonly fields?: Readonly<Record<string, unknown>>;
}

export function createRequestId(): string {
  return `req_${randomBytes(18).toString("base64url")}`;
}

export function redactForTelemetry(value: unknown, depth = 0): unknown {
  if (depth >= MAX_DEPTH) return "[TRUNCATED]";
  if (value === null || typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "string") {
    const points = [...value];
    return points.length <= MAX_STRING_CODE_POINTS ? value : `${points.slice(0, MAX_STRING_CODE_POINTS).join("")}…`;
  }
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype) return "[REDACTED]";
    const output: unknown[] = [];
    for (let index = 0; index < Math.min(value.length, 50); index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      output.push(descriptor && "value" in descriptor ? redactForTelemetry(descriptor.value, depth + 1) : "[REDACTED]");
    }
    return output;
  }
  if (typeof value !== "object") return "[REDACTED]";
  const output: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string") continue;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    output[key] = SENSITIVE_KEY.test(key) || !descriptor || !("value" in descriptor) ? "[REDACTED]" : redactForTelemetry(descriptor.value, depth + 1);
  }
  return output;
}

export function safeLogEvent(event: SafeLogEvent): Readonly<Record<string, unknown>> {
  // Optional arbitrary fields are deliberately not logged. This makes the
  // allowlist, rather than a denylist, the final telemetry trust boundary.
  const output: Record<string, unknown> = {
    requestId: event.requestId,
    routeTemplate: event.routeTemplate,
    operation: event.operation,
    status: event.status,
    latencyMs: event.latencyMs,
    actorType: event.actorType,
    policyVersion: event.policyVersion,
  };
  if (event.safeCode !== undefined) output.safeCode = event.safeCode;
  if (event.targetType !== undefined) output.targetType = event.targetType;
  return Object.freeze(output);
}

export const HIGH_SEVERITY_SIGNALS = Object.freeze([
  "AUDIT_INSERT_FAILED",
  "PUBLIC_CACHE_PURGE_FAILED",
  "TAKEDOWN_FAILED",
  "COMPARISON_INTEGRITY_ERROR",
  "UNSUPPORTED_GEOMETRY_VERSION",
] as const);

export interface BestEffortTelemetrySink {
  emit(event: Readonly<Record<string, unknown>>): Promise<void>;
}

/** Analytics/outbox telemetry cannot alter an already-decided API outcome. */
export async function emitBestEffortTelemetry(sinks: readonly BestEffortTelemetrySink[], event: SafeLogEvent): Promise<void> {
  const safe = safeLogEvent(event);
  await Promise.allSettled(sinks.map((sink) => sink.emit(safe)));
}
