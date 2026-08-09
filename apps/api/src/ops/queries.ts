import { ApiFault, notFound } from "./fault.js";
import { requireOpsRole, type Principal } from "./authorization.js";
import type { AuditEvent, ContentPointer, ReportRecord } from "../safety/store.js";

export interface ReportHistoryView {
  readonly id: string;
  readonly fromStatus: string;
  readonly toStatus: string;
  readonly revision: number;
  readonly occurredAt: string;
}

export interface OperationsReadStore {
  listReports(input: { readonly status?: string; readonly assignedModeratorId?: string; readonly cursor?: string; readonly limit: number }): Promise<{ readonly reports: readonly ReportRecord[]; readonly nextCursor: string | null }>;
  loadReport(reportId: string): Promise<{ readonly report: ReportRecord; readonly history: readonly ReportHistoryView[] } | null>;
  listAudit(input: { readonly cursor?: string; readonly limit: number }): Promise<{ readonly events: readonly AuditEvent[]; readonly nextCursor: string | null }>;
}

export interface OpsReportView {
  readonly id: string;
  readonly status: ReportRecord["status"];
  readonly revision: number;
  readonly target: ContentPointer;
  readonly reasonCode: string;
  readonly createdAt: string;
  readonly assignedToCaller: boolean;
}

function reportView(report: ReportRecord, callerId: string): OpsReportView {
  return {
    id: report.id,
    status: report.status,
    revision: report.revision,
    target: report.target,
    reasonCode: report.reasonCode,
    createdAt: new Date(report.createdAtMs).toISOString(),
    assignedToCaller: report.assignedModeratorId === callerId,
  };
}

export class OperationsQueryService {
  constructor(private readonly store: OperationsReadStore) {}

  async listReports(principal: Principal | null, input: { readonly status?: string; readonly assignedToMe?: boolean; readonly cursor?: string; readonly limit?: number }): Promise<{ readonly data: readonly OpsReportView[]; readonly nextCursor: string | null }> {
    const caller = requireOpsRole(principal, ["MODERATOR", "AUDITOR"]); // always before repository access
    const limit = input.limit ?? 20;
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20) throw new ApiFault(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
    const query: { status?: string; assignedModeratorId?: string; cursor?: string; limit: number } = { limit };
    if (input.status !== undefined) query.status = input.status;
    if (input.assignedToMe === true) query.assignedModeratorId = caller.userId;
    if (input.cursor !== undefined) query.cursor = input.cursor;
    const result = await this.store.listReports(query);
    return { data: result.reports.map((report) => reportView(report, caller.userId)), nextCursor: result.nextCursor };
  }

  async getReport(principal: Principal | null, reportId: string): Promise<{ readonly report: OpsReportView & { readonly details: string | null }; readonly history: readonly ReportHistoryView[] }> {
    const caller = requireOpsRole(principal, ["MODERATOR", "AUDITOR"]); // always before repository access
    const result = await this.store.loadReport(reportId);
    if (!result) throw notFound();
    return { report: { ...reportView(result.report, caller.userId), details: result.report.details }, history: result.history };
  }

  async listAudit(principal: Principal | null, input: { readonly cursor?: string; readonly limit?: number }): Promise<{ readonly data: readonly AuditEvent[]; readonly nextCursor: string | null }> {
    requireOpsRole(principal, ["AUDITOR"]); // restricted note access is AUDITOR-only in P0
    const limit = input.limit ?? 20;
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20) throw new ApiFault(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
    const query: { cursor?: string; limit: number } = { limit };
    if (input.cursor !== undefined) query.cursor = input.cursor;
    const result = await this.store.listAudit(query);
    return { data: result.events, nextCursor: result.nextCursor };
  }
}
