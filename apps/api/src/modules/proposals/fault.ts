export type ProposalFaultPoint = "AFTER_FEEDBACK_INSERT" | "AFTER_PROPOSAL_INSERT" | "AFTER_PLACEMENTS_INSERT" | "AFTER_IDEMPOTENCY_INSERT";
export interface ProposalFaultInjector { hit(point: ProposalFaultPoint): void }
export const NO_PROPOSAL_FAULTS: ProposalFaultInjector = Object.freeze({ hit: () => undefined });

