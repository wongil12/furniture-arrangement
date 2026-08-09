import type { DraftDocumentV1, Rotation, ValidationSummary } from "@furniture-arrangement/domain/browser";

export type { DraftDocumentV1, Rotation, ValidationSummary };

export type DraftState = "ACTIVE" | "PUBLISHED";
export type FeedbackKind = "COMMENT" | "PROPOSAL";
export type ReceptionStatus = "OPEN" | "ACKNOWLEDGED" | "PLANNED" | "DECLINED";

export class Tf03ApiError extends Error {
  constructor(
    readonly status: 400 | 404 | 409 | 422 | 503,
    readonly code: string,
    message: string,
    readonly details?: Readonly<Record<string, unknown>>,
    readonly conflicts?: ValidationSummary["conflicts"],
  ) {
    super(message);
    this.name = "Tf03ApiError";
  }
}

export interface DraftRecord {
  readonly id: string;
  readonly ownerId: string;
  readonly state: DraftState;
  readonly revision: number;
  readonly document: DraftDocumentV1;
  readonly validation: ValidationSummary;
  readonly publishedPostId: string | null;
  readonly createdAtMs: number;
  readonly updatedAtMs: number;
  readonly publishedAtMs: number | null;
}

export interface SnapshotWall {
  readonly snapshotWallId: string;
  readonly side: "TOP" | "RIGHT" | "BOTTOM" | "LEFT";
  readonly lengthMm: number;
}

export interface SnapshotStructure {
  readonly snapshotStructureId: string;
  readonly kind: "DOOR" | "WINDOW";
  readonly snapshotWallId: string;
  readonly side: SnapshotWall["side"];
  readonly offsetMm: number;
  readonly widthMm: number;
  readonly keepClearDepthMm: 800;
}

export interface SnapshotFurniture {
  readonly snapshotFurnitureId: string;
  readonly name: string;
  readonly note: string | null;
  readonly widthMm: number;
  readonly depthMm: number;
  readonly placement: Placement;
}

export interface Placement {
  readonly snapshotFurnitureId: string;
  readonly xMm: number;
  readonly yMm: number;
  readonly rotation: Rotation;
}

export interface LayoutSnapshotRecord {
  readonly id: string;
  readonly snapshotSchemaVersion: 1;
  readonly geometry: DraftDocumentV1["geometry"] & { readonly version: 1; readonly kind: "RECTANGLE" };
  readonly geometryHash: string;
  readonly walls: readonly SnapshotWall[];
  readonly structures: readonly SnapshotStructure[];
  readonly furniture: readonly SnapshotFurniture[];
  readonly createdBy: string;
  readonly createdAtMs: number;
}

export interface PostRecord {
  readonly id: string;
  readonly ownerId: string;
  readonly authorDisplayName: string;
  readonly layoutSnapshotId: string;
  readonly sourceDraftId: string;
  readonly title: string;
  readonly description: string;
  readonly publicDisclosurePolicyVersion: number;
  readonly publicDisclosureAcknowledgedAtMs: number;
  readonly createdAtMs: number;
  readonly ownPublic: boolean;
}

export interface FeedbackRecord {
  readonly id: string;
  readonly postId: string;
  readonly authorId: string;
  readonly authorDisplayName: string;
  readonly kind: FeedbackKind;
  readonly receptionStatus: ReceptionStatus;
  readonly statusRevision: number;
  readonly statusChangedAtMs: number;
  readonly statusChangedBy: string | null;
  readonly publicDisclosurePolicyVersion: number;
  readonly publicDisclosureAcknowledgedAtMs: number;
  readonly createdAtMs: number;
  readonly ownPublic: boolean;
}

export interface CommentRecord {
  readonly id: string;
  readonly feedbackId: string;
  readonly body: string;
}

export interface ProposalRecord {
  readonly id: string;
  readonly feedbackId: string;
  readonly postId: string;
  readonly baseLayoutSnapshotId: string;
  readonly description: string;
  readonly placements: readonly Placement[];
  readonly createdAtMs: number;
}

export interface AuditRecord {
  readonly id: string;
  readonly action: "DRAFT_PUBLISHED";
  readonly actorId: string;
  readonly draftId: string;
  readonly postId: string;
  readonly snapshotId: string;
  readonly requestId: string;
  readonly occurredAtMs: number;
}

export interface StoredCommandResult {
  readonly scopeId: string;
  readonly operation: string;
  readonly key: string;
  readonly requestHash: string;
  readonly status: number;
  readonly value: unknown;
  readonly resourceId: string | null;
  readonly eventId: string | null;
  readonly createdAtMs: number;
}

export interface DraftListSnapshot {
  readonly id: string;
  readonly ownerId: string;
  readonly state: DraftState;
  readonly expiresAtMs: number;
  readonly members: readonly { readonly draftId: string; readonly sortUpdatedAtMs: number; readonly sortId: string }[];
}

export interface Tf03MutableState {
  readonly drafts: Map<string, DraftRecord>;
  readonly snapshots: Map<string, LayoutSnapshotRecord>;
  readonly posts: Map<string, PostRecord>;
  readonly feedback: Map<string, FeedbackRecord>;
  readonly comments: Map<string, CommentRecord>;
  readonly proposals: Map<string, ProposalRecord>;
  readonly audits: Map<string, AuditRecord>;
  readonly idempotency: Map<string, StoredCommandResult>;
  readonly draftLists: Map<string, DraftListSnapshot>;
}

export interface Tf03Store {
  readonly state: Tf03MutableState;
  transaction<Result>(operation: (state: Tf03MutableState) => Promise<Result> | Result): Promise<Result>;
}

export interface Tf03Runtime {
  readonly now: () => number;
  readonly newId: (kind: "draft" | "snapshot" | "wall" | "structure" | "furniture" | "post" | "feedback" | "comment" | "proposal" | "audit" | "list") => string;
  readonly publicDisclosurePolicyVersion: number;
}

export const iso = (milliseconds: number): string => new Date(milliseconds).toISOString();

export function clonePublic<T>(value: T): T {
  return structuredClone(value);
}

export function commandStorageKey(scopeId: string, operation: string, key: string): string {
  return `${scopeId}\u0000${operation}\u0000${key}`;
}

