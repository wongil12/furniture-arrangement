export type PublishFaultPoint =
  | "AFTER_SNAPSHOT_HEADER_INSERT"
  | "AFTER_WALL_BATCH_INSERT"
  | "AFTER_STRUCTURE_BATCH_INSERT"
  | "AFTER_FURNITURE_BATCH_INSERT"
  | "AFTER_PLACEMENT_BATCH_INSERT"
  | "AFTER_POST_INSERT"
  | "AFTER_DRAFT_TERMINAL_UPDATE"
  | "BEFORE_IDEMPOTENCY_INSERT"
  | "AFTER_IDEMPOTENCY_INSERT"
  | "BEFORE_AUDIT_INSERT"
  | "AFTER_AUDIT_INSERT";

/** This hook is constructor-injected by tests and is never accepted from an API request. */
export interface PublishFaultInjector {
  hit(point: PublishFaultPoint): void;
}

export const NO_PUBLISH_FAULTS: PublishFaultInjector = Object.freeze({ hit: () => undefined });

