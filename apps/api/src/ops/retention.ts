export interface RetentionBoundary {
  readonly auditReportCleanupEnabled: false;
  readonly retentionPolicyVersion: null;
  readonly technicalMarkerMaxTtlSeconds: 86_400;
}

/** OQ-05 is undecided. Changing either literal requires a new accepted decision. */
export const RETENTION_BOUNDARY: RetentionBoundary = Object.freeze({
  auditReportCleanupEnabled: false,
  retentionPolicyVersion: null,
  technicalMarkerMaxTtlSeconds: 86_400,
});

export function assertDestructiveCleanupDisabled(config: RetentionBoundary = RETENTION_BOUNDARY): void {
  if (config.auditReportCleanupEnabled !== false || config.retentionPolicyVersion !== null) {
    throw new Error("OQ-05_UNAPPROVED_DESTRUCTIVE_CLEANUP");
  }
}
