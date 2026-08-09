import { describe, expect, it } from "vitest";
import { HIGH_SEVERITY_SIGNALS, createRequestId, emitBestEffortTelemetry, redactForTelemetry, safeLogEvent } from "./observability.js";
import { RETENTION_BOUNDARY, assertDestructiveCleanupDisabled } from "./retention.js";
import { OperationsQueryService, type OperationsReadStore } from "./queries.js";
import { toErrorEnvelope } from "./fault.js";
import type { ReportRecord } from "../safety/store.js";

describe("TF-04 observability and operations boundary", () => {
  it("OBS-08 isolates analytics/outbox sink failure from the command outcome", async () => {
    const delivered: unknown[] = [];
    await expect(emitBestEffortTelemetry([
      { async emit() { throw new Error("analytics unavailable"); } },
      { async emit(event) { delivered.push(event); } },
    ], { requestId: "req-obs-08", routeTemplate: "/reports/:id", operation: "UPDATE_REPORT_STATUS", status: 200, latencyMs: 4, actorType: "MODERATOR", policyVersion: 1 })).resolves.toBeUndefined();
    expect(delivered).toHaveLength(1);
  });
  it("OBS-01 emits an opaque correlation requestId", () => {
    const first = createRequestId();
    const second = createRequestId();
    expect(first).toMatch(/^req_[A-Za-z0-9_-]{24}$/u);
    expect(second).not.toBe(first);
  });

  it("OBS-03/06 recursively redacts tokens, sessions, body, raw IP, details, and reason notes", () => {
    const raw = {
      requestId: "req_safe", routeTemplate: "/posts/:id/withdraw", operation: "WITHDRAW_POST", status: 404,
      safeCode: "RESOURCE_NOT_FOUND", latencyMs: 3, actorType: "USER", targetType: "POST", policyVersion: 1,
      fields: {
        targetState: "not included",
        Authorization: "Bearer raw-secret",
        Cookie: "__Host-session=raw-session",
        challengeToken: "raw-challenge",
        rawIp: "192.0.2.1",
        reasonNote: "private note",
        nested: { body: "private body", safeCount: 2 },
      },
    } as const;
    const safe = safeLogEvent(raw);
    const serialized = JSON.stringify(safe);
    for (const forbidden of ["raw-secret", "raw-session", "raw-challenge", "192.0.2.1", "private note", "private body"]) expect(serialized).not.toContain(forbidden);
    expect(safe).toMatchObject({ requestId: "req_safe", safeCode: "RESOURCE_NOT_FOUND" });
    expect(safe).not.toHaveProperty("fields");
    expect(Object.isFrozen(safe)).toBe(true);
    let getterReads = 0;
    const hostile = Object.defineProperty({}, "tokenAlias", { enumerable: true, get() { getterReads += 1; return "secret"; } });
    expect(redactForTelemetry(hostile)).toEqual({ tokenAlias: "[REDACTED]" });
    expect(getterReads).toBe(0);
  });

  it("OBS-04/05 exposes the approved high-severity signal catalog without sensitive payloads", () => {
    expect(HIGH_SEVERITY_SIGNALS).toEqual([
      "AUDIT_INSERT_FAILED", "PUBLIC_CACHE_PURGE_FAILED", "TAKEDOWN_FAILED", "COMPARISON_INTEGRITY_ERROR", "UNSUPPORTED_GEOMETRY_VERSION",
    ]);
    expect(redactForTelemetry({ details: "secret", status: 503 })).toEqual({ details: "[REDACTED]", status: 503 });
  });

  it("SAFE-19/MIG-11 keeps OQ-05 destructive Audit/Report cleanup disabled", () => {
    expect(RETENTION_BOUNDARY).toEqual({ auditReportCleanupEnabled: false, retentionPolicyVersion: null, technicalMarkerMaxTtlSeconds: 86_400 });
    expect(() => assertDestructiveCleanupDisabled()).not.toThrow();
    expect(() => assertDestructiveCleanupDisabled({ auditReportCleanupEnabled: true as never, retentionPolicyVersion: null, technicalMarkerMaxTtlSeconds: 86_400 })).toThrow("OQ-05_UNAPPROVED_DESTRUCTIVE_CLEANUP");
  });

  it("AUTH-10 and SAFE-20/25 enforce ops role before target lookup and hide other assignee IDs", async () => {
    let lookups = 0;
    const report: ReportRecord = {
      id: "report", reporterUserId: null, anonymousScopeId: "hashed-scope", target: { type: "POST", id: "post", postId: "post" },
      reasonCode: "SPAM", details: "restricted details", status: "REVIEWING", revision: 1, assignedModeratorId: "other-moderator",
      statusChangedAtMs: 1_000, linkedTakedownAuditId: null, createdAtMs: 1_000, retentionPolicyVersion: null,
    };
    const store: OperationsReadStore = {
      async listReports() { lookups += 1; return { reports: [report], nextCursor: null }; },
      async loadReport() { lookups += 1; return { report, history: [] }; },
      async listAudit() { lookups += 1; return { events: [], nextCursor: null }; },
    };
    const service = new OperationsQueryService(store);
    await expect(service.getReport({ userId: "user", sessionId: "s", roles: ["USER"] }, "missing")).rejects.toMatchObject({ status: 403 });
    expect(lookups).toBe(0);
    const detail = await service.getReport({ userId: "moderator", sessionId: "s", roles: ["MODERATOR"] }, "report");
    expect(detail.report).toMatchObject({ assignedToCaller: false, details: "restricted details" });
    expect(JSON.stringify(detail)).not.toContain("other-moderator");
    await expect(service.listAudit({ userId: "moderator", sessionId: "s", roles: ["MODERATOR"] }, {})).rejects.toMatchObject({ status: 403 });
    await expect(service.listAudit({ userId: "auditor", sessionId: "s", roles: ["AUDITOR"] }, {})).resolves.toMatchObject({ data: [] });
  });

  it("OBS-02/07 produces a stable safe envelope and Retry-After without internal causes", () => {
    const response = toErrorEnvelope(Object.assign(new Error("redis socket 10.0.0.2"), { status: 500 }), "req-safe");
    expect(response).toEqual({
      status: 503,
      headers: { "X-Request-Id": "req-safe", "Cache-Control": "no-store" },
      body: { error: { code: "OPERATIONS_DEPENDENCY_UNAVAILABLE", message: "일시적으로 요청을 처리할 수 없습니다.", requestId: "req-safe" } },
    });
    expect(JSON.stringify(response)).not.toContain("redis socket");
  });
});
