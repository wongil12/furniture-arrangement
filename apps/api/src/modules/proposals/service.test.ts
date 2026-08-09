import { describe, expect, it } from "vitest";
import { SignedCursorCodec } from "../drafts/cursor.js";
import { MemoryTf03Store } from "../drafts/memory-store.js";
import type { DraftDocumentV1, FeedbackRecord, ProposalRecord, ReceptionStatus, Tf03Runtime } from "../drafts/model.js";
import { DraftService } from "../drafts/service.js";
import { PostService } from "../posts/service.js";
import type { ProposalFaultPoint } from "./fault.js";
import { ProposalService, type CreateProposalInput } from "./service.js";

class Runtime implements Tf03Runtime { nowMs = Date.parse("2026-08-10T00:00:00Z"); readonly publicDisclosurePolicyVersion = 1; #id = 0; now = () => this.nowMs; newId = (kind: Parameters<Tf03Runtime["newId"]>[0]) => `${kind}-${String(++this.#id).padStart(4, "0")}`; }
const secret = "proposal-cursor-secret-at-least-32-characters";
const document: DraftDocumentV1 = { snapshotSchemaVersion: 1, geometry: { version: 1, kind: "RECTANGLE", widthMm: 4_000, depthMm: 3_000 }, structures: [], furniture: [{ draftFurnitureId: "desk", name: "책상", note: null, widthMm: 1_200, depthMm: 600, placement: { xMm: 1_000, yMm: 1_200, rotation: 0 } }], publication: { title: "배치", description: "설명" } };

async function fixture(fault?: { point: ProposalFaultPoint | null }) {
  const store = new MemoryTf03Store(); const runtime = new Runtime(); const cursors = new SignedCursorCodec(secret); const drafts = new DraftService(store, runtime, cursors);
  const draft = await drafts.create("owner", document, "draft-key"); const published = await drafts.publish("owner", draft.value.id, 0, true, "publish-key", "req");
  const snapshot = store.state.snapshots.get(published.value.snapshotId!)!; const furnitureId = snapshot.furniture[0]!.snapshotFurnitureId;
  const proposals = new ProposalService(store, runtime, cursors, { hit: (point) => { if (fault?.point === point) throw new Error("proposal injected"); } });
  return { store, runtime, cursors, posts: new PostService(store, runtime, cursors), proposals, postId: published.value.postId, snapshotId: snapshot.id, furnitureId };
}

function input(snapshotId: string, furnitureId: string, overrides: Partial<CreateProposalInput> = {}): CreateProposalInput {
  return { baseLayoutSnapshotId: snapshotId, description: "책상을 옮겼습니다.", placements: [{ snapshotFurnitureId: furnitureId, xMm: 1_500, yMm: 1_200, rotation: 90 }], publicDisclosureAcknowledged: true, unchangedProposalAcknowledged: false, ...overrides };
}

function addProposal(store: MemoryTf03Store, postId: string, snapshotId: string, furnitureId: string, id: string, createdAtMs: number, status: ReceptionStatus = "OPEN", ownPublic = true): void {
  const feedback: FeedbackRecord = Object.freeze({ id: `feedback-${id}`, postId, authorId: `author-${id}`, authorDisplayName: id, kind: "PROPOSAL", receptionStatus: status, statusRevision: 0, statusChangedAtMs: createdAtMs, statusChangedBy: null, publicDisclosurePolicyVersion: 1, publicDisclosureAcknowledgedAtMs: createdAtMs, createdAtMs, ownPublic });
  const proposal: ProposalRecord = Object.freeze({ id, feedbackId: feedback.id, postId, baseLayoutSnapshotId: snapshotId, description: id, placements: [{ snapshotFurnitureId: furnitureId, xMm: 1_500, yMm: 1_200, rotation: 90 as const }], createdAtMs });
  store.state.feedback.set(feedback.id, feedback); store.state.proposals.set(proposal.id, proposal);
}

describe("ProposalService", () => {
  it("PROP-01/08/09 creates an immutable complete proposal and handles unchanged acknowledgement", async () => {
    const { store, proposals, postId, snapshotId, furnitureId } = await fixture();
    const created = await proposals.create("author", "제안자", postId, input(snapshotId, furnitureId), "proposal-key");
    expect(created).toMatchObject({ status: 201, replay: false, value: { feedback: { kind: "PROPOSAL", receptionStatus: "OPEN", statusRevision: 0 } } });
    const stored = store.state.proposals.get(created.value.proposalId)!;
    expect(stored.baseLayoutSnapshotId).toBe(snapshotId); expect(stored.placements).toHaveLength(1);
    const snapshot = store.state.snapshots.get(snapshotId)!;
    const unchanged = snapshot.furniture.map((item) => item.placement);
    await expect(proposals.create("author", "제안자", postId, input(snapshotId, furnitureId, { placements: unchanged, unchangedProposalAcknowledged: false }), "unchanged-no")).rejects.toMatchObject({ status: 422, code: "UNCHANGED_PROPOSAL_ACKNOWLEDGEMENT_REQUIRED" });
    await expect(proposals.create("author", "제안자", postId, input(snapshotId, furnitureId, { placements: unchanged, unchangedProposalAcknowledged: true }), "unchanged-yes")).resolves.toMatchObject({ status: 201 });
  });

  it("PROP-02~07 rejects missing/additional/duplicate/base/definition/collision without partial rows", async () => {
    const { store, proposals, postId, snapshotId, furnitureId } = await fixture(); const initial = () => [store.state.feedback.size, store.state.proposals.size];
    const cases: readonly [string, CreateProposalInput][] = [
      ["missing", input(snapshotId, furnitureId, { placements: [] })],
      ["extra", input(snapshotId, furnitureId, { placements: [{ snapshotFurnitureId: furnitureId, xMm: 1_500, yMm: 1_200, rotation: 0 }, { snapshotFurnitureId: "other", xMm: 0, yMm: 0, rotation: 0 }] })],
      ["duplicate", input(snapshotId, furnitureId, { placements: [{ snapshotFurnitureId: furnitureId, xMm: 1_500, yMm: 1_200, rotation: 0 }, { snapshotFurnitureId: furnitureId, xMm: 1_600, yMm: 1_200, rotation: 0 }] })],
      ["base", input("another-snapshot", furnitureId)],
      ["collision", input(snapshotId, furnitureId, { placements: [{ snapshotFurnitureId: furnitureId, xMm: 3_500, yMm: 2_800, rotation: 0 }] })],
    ];
    for (const [name, body] of cases) {
      const before = initial(); await expect(proposals.create("author", "제안자", postId, body, `invalid-${name}`)).rejects.toMatchObject({ status: 422 }); expect(initial()).toEqual(before);
    }
    const injected = { ...input(snapshotId, furnitureId), furniture: [] } as unknown as CreateProposalInput;
    await expect(proposals.create("author", "제안자", postId, injected, "invalid-definition")).rejects.toMatchObject({ status: 400 });
  });

  it("PROP-10/11/12 hides with parent and rolls back every creation stage", async () => {
    for (const point of ["AFTER_FEEDBACK_INSERT", "AFTER_PROPOSAL_INSERT", "AFTER_PLACEMENTS_INSERT", "AFTER_IDEMPOTENCY_INSERT"] as const) {
      const fault = { point: point as ProposalFaultPoint | null }; const { store, proposals, postId, snapshotId, furnitureId } = await fixture(fault); const before = store.state.idempotency.size;
      await expect(proposals.create("author", "제안자", postId, input(snapshotId, furnitureId), "fault-key")).rejects.toThrow("proposal injected");
      expect(store.state.feedback.size).toBe(0); expect(store.state.proposals.size).toBe(0); expect(store.state.idempotency.size).toBe(before);
      fault.point = null; await expect(proposals.create("author", "제안자", postId, input(snapshotId, furnitureId), "fault-key")).resolves.toMatchObject({ status: 201 });
      store.hidePost(postId); expect(() => proposals.get(postId, [...store.state.proposals.keys()][0]!)).toThrow(expect.objectContaining({ status: 404 }));
    }
  });

  it("PREAD-06/07/08 paginates proposals in stable tuple order with status filtering", async () => {
    const { store, proposals, postId, snapshotId, furnitureId } = await fixture(); const start = Date.parse("2026-08-10T07:00:00Z");
    for (let index = 22; index >= 1; index -= 1) addProposal(store, postId, snapshotId, furnitureId, `proposal-${String(index).padStart(2, "0")}`, start + index, index % 2 === 0 ? "ACKNOWLEDGED" : "OPEN");
    const first = proposals.list(postId); const second = proposals.list(postId, null, first.nextCursor);
    expect(first.data.map((item) => item.id)).toEqual(Array.from({ length: 20 }, (_, index) => `proposal-${String(index + 1).padStart(2, "0")}`)); expect(second.data.map((item) => item.id)).toEqual(["proposal-21", "proposal-22"]);
    expect(proposals.list(postId, "ACKNOWLEDGED").data.every((item) => item.feedback.receptionStatus === "ACKNOWLEDGED")).toBe(true);
    addProposal(store, postId, snapshotId, furnitureId, "proposal-c", start, "OPEN"); addProposal(store, postId, snapshotId, furnitureId, "proposal-b", start, "OPEN"); addProposal(store, postId, snapshotId, furnitureId, "proposal-a", start, "OPEN");
    expect(proposals.list(postId, "OPEN").data.slice(0, 3).map((item) => item.id)).toEqual(["proposal-a", "proposal-b", "proposal-c"]);
    expect(proposals.get(postId, "proposal-01")).toMatchObject({ baseLayoutSnapshotId: snapshotId, comparisonUrl: expect.stringContaining("/comparison") });
  });

  it("PREAD-09/10/11 binds resource cursor, includes later rows, and excludes newly hidden rows", async () => {
    const { store, proposals, posts, postId, snapshotId, furnitureId } = await fixture(); const start = Date.parse("2026-08-10T08:00:00Z");
    for (let index = 1; index <= 22; index += 1) addProposal(store, postId, snapshotId, furnitureId, `proposal-${String(index).padStart(2, "0")}`, start + index);
    const first = proposals.list(postId); store.hideFeedback("feedback-proposal-21"); addProposal(store, postId, snapshotId, furnitureId, "proposal-23", start + 23);
    expect(proposals.list(postId, null, first.nextCursor).data.map((item) => item.id)).toEqual(["proposal-22", "proposal-23"]);
    expect(() => posts.listComments(postId, null, first.nextCursor)).toThrow(expect.objectContaining({ status: 400, code: "INVALID_CURSOR" }));
    expect(() => proposals.list(postId, null, "bad")).toThrow(expect.objectContaining({ status: 400 }));
    expect(() => proposals.list(postId, null, null, 21)).toThrow(expect.objectContaining({ status: 400 }));
  });
});
