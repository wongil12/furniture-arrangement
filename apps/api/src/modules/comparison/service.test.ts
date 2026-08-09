import { describe, expect, it } from "vitest";
import { SignedCursorCodec } from "../drafts/cursor.js";
import { MemoryTf03Store } from "../drafts/memory-store.js";
import type { DraftDocumentV1, ProposalRecord, Tf03Runtime } from "../drafts/model.js";
import { DraftService } from "../drafts/service.js";
import { ProposalService } from "../proposals/service.js";
import { derivePreviewProjection } from "./preview.js";
import { ComparisonService } from "./service.js";

class Runtime implements Tf03Runtime { nowMs = Date.parse("2026-08-10T00:00:00Z"); readonly publicDisclosurePolicyVersion = 1; #id = 0; now = () => this.nowMs; newId = (kind: Parameters<Tf03Runtime["newId"]>[0]) => `${kind}-${++this.#id}`; }
const document: DraftDocumentV1 = { snapshotSchemaVersion: 1, geometry: { version: 1, kind: "RECTANGLE", widthMm: 4_000, depthMm: 3_000 }, structures: [], furniture: [{ draftFurnitureId: "desk", name: "책상", note: null, widthMm: 1_200, depthMm: 600, placement: { xMm: 1_000, yMm: 1_200, rotation: 0 } }], publication: { title: "배치", description: "설명" } };

async function fixture() {
  const store = new MemoryTf03Store(); const runtime = new Runtime(); const cursor = new SignedCursorCodec("comparison-secret-at-least-thirty-two-characters"); const drafts = new DraftService(store, runtime, cursor);
  const draft = await drafts.create("owner", document, "draft-key"); const published = await drafts.publish("owner", draft.value.id, 0, true, "publish-key", "req"); const snapshot = store.state.snapshots.get(published.value.snapshotId!)!; const furnitureId = snapshot.furniture[0]!.snapshotFurnitureId;
  const proposalService = new ProposalService(store, runtime, cursor); const created = await proposalService.create("author", "제안자", published.value.postId, { baseLayoutSnapshotId: snapshot.id, description: "제안", placements: [{ snapshotFurnitureId: furnitureId, xMm: 1_500, yMm: 1_200, rotation: 90 }], publicDisclosureAcknowledged: true, unchangedProposalAcknowledged: false }, "proposal-key");
  return { store, postId: published.value.postId, proposalId: created.value.proposalId, snapshot, furnitureId };
}

function replacePlacement(store: MemoryTf03Store, proposalId: string, xMm: number, yMm: number, rotation: 0 | 90 | 180 | 270): void {
  const proposal = store.state.proposals.get(proposalId)!; const furnitureId = proposal.placements[0]!.snapshotFurnitureId;
  store.state.proposals.set(proposalId, Object.freeze({ ...proposal, placements: [Object.freeze({ snapshotFurnitureId: furnitureId, xMm, yMm, rotation })] }));
}

describe("ComparisonService", () => {
  it("CMP-01~04 calculates moved, rotated, combined, and unchanged deterministically", async () => {
    const { store, postId, proposalId } = await fixture(); const service = new ComparisonService(store);
    replacePlacement(store, proposalId, 1_500, 1_200, 0); expect(service.get(postId, proposalId).changes[0]).toMatchObject({ moved: true, rotated: false, unchanged: false });
    replacePlacement(store, proposalId, 1_000, 1_200, 90); expect(service.get(postId, proposalId).changes[0]).toMatchObject({ moved: false, rotated: true, unchanged: false });
    replacePlacement(store, proposalId, 1_500, 1_200, 90); expect(service.get(postId, proposalId).changes[0]).toMatchObject({ moved: true, rotated: true, unchanged: false });
    replacePlacement(store, proposalId, 1_000, 1_200, 0); expect(service.get(postId, proposalId)).toMatchObject({ allUnchanged: true, changes: [{ unchanged: true }] });
  });

  it("CMP-05/06 reports safe integrity errors with high-severity observation", async () => {
    const { store, postId, proposalId } = await fixture(); const signals: string[] = []; const service = new ComparisonService(store, { highSeverity: (code) => signals.push(code) });
    const proposal = store.state.proposals.get(proposalId)!;
    store.state.proposals.set(proposalId, Object.freeze({ ...proposal, placements: [] }));
    expect(() => service.get(postId, proposalId)).toThrow(expect.objectContaining({ status: 409, code: "COMPARISON_INTEGRITY_ERROR", message: "비교 데이터를 표시할 수 없습니다." }));
    store.state.proposals.set(proposalId, Object.freeze({ ...proposal, baseLayoutSnapshotId: "wrong-snapshot" }) as ProposalRecord);
    expect(() => service.get(postId, proposalId)).toThrow(expect.objectContaining({ status: 409, code: "COMPARISON_INTEGRITY_ERROR" }));
    expect(signals).toEqual(["COMPARISON_INTEGRITY_ERROR", "COMPARISON_INTEGRITY_ERROR"]);
  });

  it("CMP-07 hides parent/proposal and CMP-08/PREAD-12 remains read-only", async () => {
    const { store, postId, proposalId } = await fixture(); const service = new ComparisonService(store); const proposal = store.state.proposals.get(proposalId)!;
    const before = JSON.stringify({ drafts: [...store.state.drafts], snapshots: [...store.state.snapshots], posts: [...store.state.posts], feedback: [...store.state.feedback], proposals: [...store.state.proposals], audits: [...store.state.audits], idempotency: [...store.state.idempotency] });
    expect(service.get(postId, proposalId).proposalId).toBe(proposalId); expect(service.get(postId, proposalId).proposalId).toBe(proposalId);
    expect(JSON.stringify({ drafts: [...store.state.drafts], snapshots: [...store.state.snapshots], posts: [...store.state.posts], feedback: [...store.state.feedback], proposals: [...store.state.proposals], audits: [...store.state.audits], idempotency: [...store.state.idempotency] })).toBe(before);
    store.hideFeedback(proposal.feedbackId); expect(() => service.get(postId, proposalId)).toThrow(expect.objectContaining({ status: 404 }));
    store.state.feedback.set(proposal.feedbackId, Object.freeze({ ...store.state.feedback.get(proposal.feedbackId)!, ownPublic: true })); store.hidePost(postId);
    expect(() => service.get(postId, proposalId)).toThrow(expect.objectContaining({ status: 404 }));
  });

  it("VER-08/09 returns detached read models and a versioned pure preview cache key", async () => {
    const { store, postId, proposalId, snapshot } = await fixture(); const service = new ComparisonService(store); const before = JSON.stringify(snapshot);
    const view = service.get(postId, proposalId); (view.snapshot.furniture as unknown as { name: string }[])[0]!.name = "mutated response";
    const preview = derivePreviewProjection(snapshot, { previewProfileVersion: "r4-a-1", rendererVersion: "renderer-1", defaultFurnitureHeightMm: 750 });
    expect(preview).toMatchObject({ disclaimer: "SIMPLIFIED_HEIGHT_PREVIEW", furniturePrisms: [{ heightMm: 750 }] }); expect(preview.cacheKey).toHaveLength(64);
    expect(JSON.stringify(store.state.snapshots.get(snapshot.id))).toBe(before);
  });
});
