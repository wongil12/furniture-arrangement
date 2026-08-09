import { describe, expect, it } from "vitest";
import { SignedCursorCodec } from "../drafts/cursor.js";
import { MemoryTf03Store } from "../drafts/memory-store.js";
import type { CommentRecord, DraftDocumentV1, FeedbackRecord, ReceptionStatus, Tf03Runtime } from "../drafts/model.js";
import { DraftService } from "../drafts/service.js";
import { PostService } from "./service.js";

const secret = "post-test-cursor-secret-at-least-32-characters";
class Runtime implements Tf03Runtime {
  nowMs = Date.parse("2026-08-10T00:00:00Z"); readonly publicDisclosurePolicyVersion = 1; #id = 0;
  now = () => this.nowMs;
  newId = (kind: Parameters<Tf03Runtime["newId"]>[0]) => `${kind}-${++this.#id}`;
}
const document: DraftDocumentV1 = { snapshotSchemaVersion: 1, geometry: { version: 1, kind: "RECTANGLE", widthMm: 4_000, depthMm: 3_000 }, structures: [], furniture: [{ draftFurnitureId: "desk", name: "책상", note: null, widthMm: 1_200, depthMm: 600, placement: { xMm: 1_000, yMm: 1_200, rotation: 0 } }], publication: { title: "배치", description: "설명" } };

async function fixture() {
  const store = new MemoryTf03Store(); const runtime = new Runtime(); const cursor = new SignedCursorCodec(secret); const drafts = new DraftService(store, runtime, cursor);
  const draft = await drafts.create("owner", document, "draft-key");
  const published = await drafts.publish("owner", draft.value.id, 0, true, "publish-key", "req");
  return { store, runtime, cursor, posts: new PostService(store, runtime, cursor), postId: published.value.postId };
}

function addComment(store: MemoryTf03Store, postId: string, id: string, createdAtMs: number, receptionStatus: ReceptionStatus = "OPEN", ownPublic = true): void {
  const feedback: FeedbackRecord = Object.freeze({ id: `feedback-${id}`, postId, authorId: `author-${id}`, authorDisplayName: id, kind: "COMMENT", receptionStatus, statusRevision: 0, statusChangedAtMs: createdAtMs, statusChangedBy: null, publicDisclosurePolicyVersion: 1, publicDisclosureAcknowledgedAtMs: createdAtMs, createdAtMs, ownPublic });
  const comment: CommentRecord = Object.freeze({ id, feedbackId: feedback.id, body: `body ${id}` });
  store.state.feedback.set(feedback.id, feedback); store.state.comments.set(comment.id, comment);
}

describe("PostService public reads", () => {
  it("creates immutable comments atomically with normalized idempotency and parent visibility", async () => {
    const { store, posts, postId } = await fixture();
    const created = await posts.createComment("author", "작성자", postId, { body: "  줄바꿈\n댓글  ", publicDisclosureAcknowledged: true }, "comment-key");
    expect(created).toMatchObject({ status: 201, replay: false, value: { feedback: { kind: "COMMENT", receptionStatus: "OPEN" } } });
    expect(store.state.comments.get(created.value.commentId)?.body).toBe("줄바꿈\n댓글");
    await expect(posts.createComment("author", "작성자", postId, { body: "줄바꿈\n댓글", publicDisclosureAcknowledged: true }, "comment-key")).resolves.toMatchObject({ replay: true, status: 201 });
    await expect(posts.createComment("author", "작성자", postId, { body: "다른 댓글", publicDisclosureAcknowledged: true }, "comment-key")).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_KEY_REUSED" });
    store.hidePost(postId);
    await expect(posts.createComment("author", "작성자", postId, { body: "숨김 부모", publicDisclosureAcknowledged: true }, "comment-hidden")).rejects.toMatchObject({ status: 404 });
  });

  it("PREAD-01/05 and AUTH-05/06 expose a complete public projection and effective-public counts only", async () => {
    const { store, posts, postId } = await fixture(); const now = Date.parse("2026-08-10T01:00:00Z");
    for (const [index, status] of (["OPEN", "ACKNOWLEDGED", "PLANNED", "DECLINED"] as const).entries()) {
      addComment(store, postId, `visible-${status}`, now + index, status);
      addComment(store, postId, `hidden-${status}`, now + 10 + index, status, false);
    }
    const detail = posts.get(postId);
    expect(detail).toMatchObject({ id: postId, title: "배치", feedbackCounts: { OPEN: 1, ACKNOWLEDGED: 1, PLANNED: 1, DECLINED: 1 }, links: { comments: `/posts/${postId}/comments`, proposals: `/posts/${postId}/proposals` }, snapshot: { snapshotSchemaVersion: 1 } });
    expect(detail).not.toHaveProperty("ownerId"); expect(detail.snapshot).not.toHaveProperty("createdBy");
    store.hidePost(postId);
    expect(() => posts.get(postId)).toThrow(expect.objectContaining({ status: 404, code: "RESOURCE_NOT_FOUND" }));
    expect(() => posts.listComments(postId)).toThrow(expect.objectContaining({ status: 404 }));
    expect(() => posts.directSnapshot()).toThrow(expect.objectContaining({ status: 404 }));
  });

  it("PREAD-02/03/04 paginates 20+2 in stable child-id order and preserves status-filter chronology", async () => {
    const { store, posts, postId } = await fixture(); const start = Date.parse("2026-08-10T02:00:00Z");
    for (let index = 22; index >= 1; index -= 1) addComment(store, postId, `comment-${String(index).padStart(2, "0")}`, start + index * 60_000, index % 2 === 0 ? "PLANNED" : "OPEN");
    const first = posts.listComments(postId); const second = posts.listComments(postId, null, first.nextCursor);
    expect(first.limit).toBe(20); expect(first.data.map((item) => item.id)).toEqual(Array.from({ length: 20 }, (_, index) => `comment-${String(index + 1).padStart(2, "0")}`));
    expect(second.data.map((item) => item.id)).toEqual(["comment-21", "comment-22"]); expect(second.nextCursor).toBeNull();
    const planned = posts.listComments(postId, "PLANNED");
    expect(planned.data.map((item) => item.id)).toEqual(Array.from({ length: 11 }, (_, index) => `comment-${String((index + 1) * 2).padStart(2, "0")}`));
    addComment(store, postId, "comment-c", start, "OPEN"); addComment(store, postId, "comment-b", start, "OPEN"); addComment(store, postId, "comment-a", start, "OPEN");
    expect(posts.listComments(postId, "OPEN").data.slice(0, 3).map((item) => item.id)).toEqual(["comment-a", "comment-b", "comment-c"]);
  });

  it("PREAD-09 binds opaque cursors to resource, parent, filter and rejects malformed/oversize requests safely", async () => {
    const { store, posts, postId } = await fixture(); const start = Date.parse("2026-08-10T03:00:00Z");
    for (let index = 1; index <= 21; index += 1) addComment(store, postId, `comment-${String(index).padStart(2, "0")}`, start + index);
    const cursor = posts.listComments(postId).nextCursor!;
    expect(() => posts.listComments(postId, null, "malformed")).toThrow(expect.objectContaining({ status: 400, code: "INVALID_CURSOR" }));
    expect(() => posts.listComments(postId, "PLANNED", cursor)).toThrow(expect.objectContaining({ status: 400 }));
    expect(() => posts.listComments("another-post", null, cursor)).toThrow(expect.objectContaining({ status: 404 }));
    expect(() => posts.listComments(postId, null, null, 21)).toThrow(expect.objectContaining({ status: 400 }));
  });

  it("PREAD-10 live keyset includes later append after boundary without prior duplicates", async () => {
    const { store, posts, postId } = await fixture(); const start = Date.parse("2026-08-10T04:00:00Z");
    for (let index = 1; index <= 21; index += 1) addComment(store, postId, `comment-${String(index).padStart(2, "0")}`, start + index);
    const first = posts.listComments(postId);
    addComment(store, postId, "comment-22", start + 22);
    const continuation = posts.listComments(postId, null, first.nextCursor);
    expect(continuation.data.map((item) => item.id)).toEqual(["comment-21", "comment-22"]);
    expect(new Set([...first.data, ...continuation.data].map((item) => item.id)).size).toBe(22);
    expect(posts.listComments(postId).data).toHaveLength(20);
  });

  it("PREAD-11 removes a newly hidden continuation row and compacts counts/list", async () => {
    const { store, posts, postId } = await fixture(); const start = Date.parse("2026-08-10T05:00:00Z");
    for (let index = 1; index <= 22; index += 1) addComment(store, postId, `comment-${String(index).padStart(2, "0")}`, start + index);
    const first = posts.listComments(postId); store.hideFeedback("feedback-comment-21");
    expect(posts.listComments(postId, null, first.nextCursor).data.map((item) => item.id)).toEqual(["comment-22"]);
    expect(posts.get(postId).feedbackCounts.OPEN).toBe(21);
  });

  it("PREAD-12 repeats public GETs with zero writes and byte-stable persisted projection", async () => {
    const { store, posts, postId } = await fixture(); addComment(store, postId, "comment-01", Date.parse("2026-08-10T06:00:00Z"));
    const beforeCounts = { drafts: store.state.drafts.size, snapshots: store.state.snapshots.size, posts: store.state.posts.size, feedback: store.state.feedback.size, comments: store.state.comments.size, proposals: store.state.proposals.size, audits: store.state.audits.size, idempotency: store.state.idempotency.size };
    const first = JSON.stringify({ post: posts.get(postId), comments: posts.listComments(postId) });
    const second = JSON.stringify({ post: posts.get(postId), comments: posts.listComments(postId) });
    expect(second).toBe(first);
    expect({ drafts: store.state.drafts.size, snapshots: store.state.snapshots.size, posts: store.state.posts.size, feedback: store.state.feedback.size, comments: store.state.comments.size, proposals: store.state.proposals.size, audits: store.state.audits.size, idempotency: store.state.idempotency.size }).toEqual(beforeCounts);
  });

  it("VER-04 fails closed on a stored unsupported geometry without process failure", async () => {
    const { store, posts, postId } = await fixture(); const post = store.state.posts.get(postId)!; const snapshot = store.state.snapshots.get(post.layoutSnapshotId)!;
    store.state.snapshots.set(snapshot.id, { ...snapshot, geometry: { version: 99, kind: "FUTURE" } } as unknown as typeof snapshot);
    expect(() => posts.get(postId)).toThrow(expect.objectContaining({ status: 409, code: "UNSUPPORTED_GEOMETRY_VERSION" }));
  });
});
