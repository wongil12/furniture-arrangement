import { Tf03ApiError, clonePublic, type Placement, type Tf03Store } from "../drafts/model.js";
import { requirePublicFeedback, requirePublicPost, toSnapshotView, type PublicSnapshotView } from "../posts/service.js";

export interface ComparisonChange {
  readonly snapshotFurnitureId: string;
  readonly name: string;
  readonly moved: boolean;
  readonly rotated: boolean;
  readonly unchanged: boolean;
  readonly original: Omit<Placement, "snapshotFurnitureId">;
  readonly proposal: Omit<Placement, "snapshotFurnitureId">;
}

export interface ComparisonView {
  readonly postId: string;
  readonly proposalId: string;
  readonly baseLayoutSnapshotId: string;
  readonly snapshot: PublicSnapshotView;
  readonly changes: readonly ComparisonChange[];
  readonly allUnchanged: boolean;
}

export interface IntegrityObserver { highSeverity(code: "COMPARISON_INTEGRITY_ERROR" | "UNSUPPORTED_GEOMETRY_VERSION", context: Readonly<{ postId: string; proposalId: string }>): void }
const NOOP_OBSERVER: IntegrityObserver = Object.freeze({ highSeverity: () => undefined });

export class ComparisonService {
  constructor(private readonly store: Tf03Store, private readonly observer: IntegrityObserver = NOOP_OBSERVER) {}

  get(postId: string, proposalId: string): ComparisonView {
    const post = requirePublicPost(this.store.state, postId);
    const proposal = this.store.state.proposals.get(proposalId);
    if (!proposal || proposal.postId !== postId) throw new Tf03ApiError(404, "RESOURCE_NOT_FOUND", "요청한 리소스를 찾을 수 없습니다.");
    requirePublicFeedback(this.store.state, postId, proposal.feedbackId, "PROPOSAL");
    const snapshot = this.store.state.snapshots.get(post.layoutSnapshotId);
    if (!snapshot || proposal.baseLayoutSnapshotId !== snapshot.id) return this.integrity(postId, proposalId, "COMPARISON_INTEGRITY_ERROR");
    if (snapshot.snapshotSchemaVersion !== 1 || snapshot.geometry.version !== 1 || snapshot.geometry.kind !== "RECTANGLE") return this.integrity(postId, proposalId, "UNSUPPORTED_GEOMETRY_VERSION");
    const proposed = new Map(proposal.placements.map((item) => [item.snapshotFurnitureId, item]));
    if (proposed.size !== proposal.placements.length || proposed.size !== snapshot.furniture.length || snapshot.furniture.some((item) => !proposed.has(item.snapshotFurnitureId))) return this.integrity(postId, proposalId, "COMPARISON_INTEGRITY_ERROR");
    const changes = snapshot.furniture.map((item) => {
      const next = proposed.get(item.snapshotFurnitureId)!;
      const moved = item.placement.xMm !== next.xMm || item.placement.yMm !== next.yMm;
      const rotated = item.placement.rotation !== next.rotation;
      return Object.freeze({ snapshotFurnitureId: item.snapshotFurnitureId, name: item.name, moved, rotated, unchanged: !moved && !rotated, original: { xMm: item.placement.xMm, yMm: item.placement.yMm, rotation: item.placement.rotation }, proposal: { xMm: next.xMm, yMm: next.yMm, rotation: next.rotation } });
    });
    return clonePublic({ postId, proposalId, baseLayoutSnapshotId: snapshot.id, snapshot: toSnapshotView(snapshot), changes, allUnchanged: changes.every((item) => item.unchanged) });
  }

  private integrity(postId: string, proposalId: string, code: "COMPARISON_INTEGRITY_ERROR" | "UNSUPPORTED_GEOMETRY_VERSION"): never {
    this.observer.highSeverity(code, { postId, proposalId });
    throw new Tf03ApiError(409, code, "비교 데이터를 표시할 수 없습니다.");
  }
}
