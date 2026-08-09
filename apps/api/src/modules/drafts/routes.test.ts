import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { ApiFault } from "../../ops/fault.js";
import { ComparisonService } from "../comparison/service.js";
import { PostService, type FeedbackCreationQuota } from "../posts/service.js";
import { ProposalService } from "../proposals/service.js";
import { SignedCursorCodec } from "./cursor.js";
import { registerTf03Routes } from "./index.js";
import { MemoryTf03Store } from "./memory-store.js";
import type { DraftDocumentV1, Tf03Runtime } from "./model.js";
import { DraftService } from "./service.js";

class Runtime implements Tf03Runtime {
  nowMs = Date.parse("2026-08-10T00:00:00Z");
  readonly publicDisclosurePolicyVersion = 1;
  #id = 0;
  now = () => this.nowMs;
  newId = (kind: Parameters<Tf03Runtime["newId"]>[0]) => `${kind}-${String(++this.#id).padStart(4, "0")}`;
}

const document: DraftDocumentV1 = {
  snapshotSchemaVersion: 1,
  geometry: { version: 1, kind: "RECTANGLE", widthMm: 4_000, depthMm: 3_000 },
  structures: [],
  furniture: [{ draftFurnitureId: "desk", name: "책상", note: null, widthMm: 1_200, depthMm: 600, placement: { xMm: 1_000, yMm: 1_200, rotation: 0 } }],
  publication: { title: "배치", description: "설명" },
};

class Quota implements FeedbackCreationQuota {
  mode: "ALLOW" | "RATE" | "OUTAGE" = "ALLOW";
  readonly calls: Array<{ readonly kind: "COMMENT" | "PROPOSAL"; readonly authorId: string }> = [];
  hold: Promise<void> | null = null;
  onReserve: (() => void) | null = null;

  async reserve(kind: "COMMENT" | "PROPOSAL", authorId: string): Promise<void> {
    this.calls.push({ kind, authorId });
    const onReserve = this.onReserve;
    this.onReserve = null;
    onReserve?.();
    if (this.hold) await this.hold;
    if (this.mode === "RATE") throw new ApiFault(429, "RATE_LIMITED", "요청이 너무 많습니다.", { retryAfterSeconds: 60 });
    if (this.mode === "OUTAGE") throw new ApiFault(503, "SAFETY_DEPENDENCY_UNAVAILABLE", "일시적으로 요청을 처리할 수 없습니다.");
  }
}

async function fixture() {
  const store = new MemoryTf03Store();
  const runtime = new Runtime();
  const cursors = new SignedCursorCodec("route-cursor-secret-at-least-thirty-two-characters");
  const quota = new Quota();
  const drafts = new DraftService(store, runtime, cursors);
  const posts = new PostService(store, runtime, cursors, quota);
  const proposals = new ProposalService(store, runtime, cursors, undefined, quota);
  const app = Fastify();
  registerTf03Routes(app, {
    drafts,
    posts,
    proposals,
    comparisons: new ComparisonService(store),
    requirePrincipal: () => ({ userId: "author", displayName: "작성자" }),
  });
  await app.ready();
  return { app, quota, store };
}

function response(reply: { readonly payload: string }): { readonly data?: Record<string, unknown>; readonly error?: Record<string, unknown>; readonly meta?: Record<string, unknown> } {
  return JSON.parse(reply.payload) as { readonly data?: Record<string, unknown>; readonly error?: Record<string, unknown>; readonly meta?: Record<string, unknown> };
}

describe("TF-03 Fastify + TypeBox routes", () => {
  it("injects Draft commands and anonymous public reads through the registered boundary", async () => {
    const { app } = await fixture();
    try {
      const created = await app.inject({ method: "POST", url: "/api/v1/drafts", headers: { "idempotency-key": "draft-create" }, payload: { document } });
      expect(created.statusCode).toBe(201);
      const draftId = response(created).data?.id as string;
      expect(response(created).meta).toMatchObject({ replay: false });

      const listed = await app.inject({ method: "GET", url: "/api/v1/drafts?state=ACTIVE" });
      expect(listed.statusCode).toBe(200);
      expect((response(listed).data?.data as Array<{ draftId: string }>).map((item) => item.draftId)).toEqual([draftId]);

      const published = await app.inject({ method: "POST", url: `/api/v1/drafts/${draftId}/publish`, headers: { "idempotency-key": "draft-publish" }, payload: { expectedRevision: 0, publicDisclosureAcknowledged: true } });
      expect(published.statusCode).toBe(201);
      const postId = response(published).data?.postId as string;
      const post = await app.inject({ method: "GET", url: `/api/v1/posts/${postId}` });
      expect(post.statusCode).toBe(200);
      expect(response(post).data).toMatchObject({ id: postId, links: { comments: `/posts/${postId}/comments` } });
    } finally {
      await app.close();
    }
  });

  it("validates request shapes and returns a safe TypeBox validation envelope", async () => {
    const { app } = await fixture();
    try {
      const invalid = await app.inject({ method: "GET", url: "/api/v1/drafts?state=ACTIVE&limit=21" });
      expect(invalid.statusCode).toBe(400);
      expect(response(invalid).error).toMatchObject({ code: "VALIDATION_FAILED", requestId: expect.any(String) });
    } finally {
      await app.close();
    }
  });

  it("replays Comment/Proposal before quota, preserves hash conflicts, and reserves only new intent", async () => {
    const { app, quota, store } = await fixture();
    try {
      const draft = await app.inject({ method: "POST", url: "/api/v1/drafts", headers: { "idempotency-key": "draft-create" }, payload: { document } });
      expect(draft.statusCode).toBe(201);
      const draftId = response(draft).data?.id as string;
      const published = await app.inject({ method: "POST", url: `/api/v1/drafts/${draftId}/publish`, headers: { "idempotency-key": "draft-publish" }, payload: { expectedRevision: 0, publicDisclosureAcknowledged: true } });
      expect(published.statusCode).toBe(201);
      const postId = response(published).data?.postId as string;
      const snapshot = [...store.state.snapshots.values()][0]!;
      expect(snapshot).toBeDefined();
      const before = { feedback: store.state.feedback.size, comments: store.state.comments.size, proposals: store.state.proposals.size, idempotency: store.state.idempotency.size };

      const commentPayload = { body: "의견", publicDisclosureAcknowledged: true };
      const firstComment = await app.inject({ method: "POST", url: `/api/v1/posts/${postId}/comments`, headers: { "idempotency-key": "comment-success" }, payload: commentPayload });
      expect(firstComment.statusCode).toBe(201);
      expect(quota.calls).toHaveLength(1);

      quota.mode = "RATE";
      const commentReplay = await app.inject({ method: "POST", url: `/api/v1/posts/${postId}/comments`, headers: { "idempotency-key": "comment-success" }, payload: commentPayload });
      expect(commentReplay.statusCode).toBe(201);
      expect(response(commentReplay).data).toEqual(response(firstComment).data);
      expect(response(commentReplay).meta).toMatchObject({ replay: true });
      expect(quota.calls).toHaveLength(1);
      const commentConflict = await app.inject({ method: "POST", url: `/api/v1/posts/${postId}/comments`, headers: { "idempotency-key": "comment-success" }, payload: { body: "다른 의견", publicDisclosureAcknowledged: true } });
      expect(commentConflict.statusCode).toBe(409);
      expect(response(commentConflict).error).toMatchObject({ code: "IDEMPOTENCY_KEY_REUSED" });
      expect(quota.calls).toHaveLength(1);
      const commentRate = await app.inject({ method: "POST", url: `/api/v1/posts/${postId}/comments`, headers: { "idempotency-key": "comment-rate" }, payload: commentPayload });
      expect(commentRate.statusCode).toBe(429);
      expect(commentRate.headers["retry-after"]).toBe("60");
      expect(response(commentRate).error).toMatchObject({ code: "RATE_LIMITED" });
      expect(quota.calls).toHaveLength(2);

      const proposalPayload = { baseLayoutSnapshotId: snapshot.id, description: "재배치", placements: snapshot.furniture.map((item) => ({ snapshotFurnitureId: item.snapshotFurnitureId, xMm: item.placement.xMm, yMm: item.placement.yMm, rotation: item.placement.rotation })), publicDisclosureAcknowledged: true, unchangedProposalAcknowledged: true };
      quota.mode = "ALLOW";
      const firstProposal = await app.inject({ method: "POST", url: `/api/v1/posts/${postId}/proposals`, headers: { "idempotency-key": "proposal-success" }, payload: proposalPayload });
      expect(firstProposal.statusCode).toBe(201);
      expect(quota.calls).toHaveLength(3);
      quota.mode = "OUTAGE";
      const proposalReplay = await app.inject({ method: "POST", url: `/api/v1/posts/${postId}/proposals`, headers: { "idempotency-key": "proposal-success" }, payload: proposalPayload });
      expect(proposalReplay.statusCode).toBe(201);
      expect(response(proposalReplay).data).toEqual(response(firstProposal).data);
      expect(response(proposalReplay).meta).toMatchObject({ replay: true });
      expect(quota.calls).toHaveLength(3);
      const proposalConflict = await app.inject({ method: "POST", url: `/api/v1/posts/${postId}/proposals`, headers: { "idempotency-key": "proposal-success" }, payload: { ...proposalPayload, description: "다른 재배치" } });
      expect(proposalConflict.statusCode).toBe(409);
      expect(response(proposalConflict).error).toMatchObject({ code: "IDEMPOTENCY_KEY_REUSED" });
      expect(quota.calls).toHaveLength(3);
      const proposalOutage = await app.inject({ method: "POST", url: `/api/v1/posts/${postId}/proposals`, headers: { "idempotency-key": "proposal-outage" }, payload: proposalPayload });
      expect(proposalOutage.statusCode).toBe(503);
      expect(response(proposalOutage).error).toMatchObject({ code: "SAFETY_DEPENDENCY_UNAVAILABLE" });
      expect(quota.calls).toHaveLength(4);
      expect({ feedback: store.state.feedback.size, comments: store.state.comments.size, proposals: store.state.proposals.size, idempotency: store.state.idempotency.size }).toEqual({ ...before, feedback: before.feedback + 2, comments: before.comments + 1, proposals: before.proposals + 1, idempotency: before.idempotency + 2 });
    } finally {
      await app.close();
    }
  });

  it("serializes concurrent same-key Comment retries so quota is reserved once", async () => {
    const { app, quota, store } = await fixture();
    try {
      const draft = await app.inject({ method: "POST", url: "/api/v1/drafts", headers: { "idempotency-key": "draft-create" }, payload: { document } });
      const draftId = response(draft).data?.id as string;
      const published = await app.inject({ method: "POST", url: `/api/v1/drafts/${draftId}/publish`, headers: { "idempotency-key": "draft-publish" }, payload: { expectedRevision: 0, publicDisclosureAcknowledged: true } });
      const postId = response(published).data?.postId as string;
      let release!: () => void;
      quota.hold = new Promise<void>((resolve) => { release = resolve; });
      const reserved = new Promise<void>((resolve) => { quota.onReserve = resolve; });
      const payload = { body: "동시 요청", publicDisclosureAcknowledged: true };
      const first = app.inject({ method: "POST", url: `/api/v1/posts/${postId}/comments`, headers: { "idempotency-key": "comment-concurrent" }, payload });
      await reserved;
      const retry = app.inject({ method: "POST", url: `/api/v1/posts/${postId}/comments`, headers: { "idempotency-key": "comment-concurrent" }, payload });
      release();
      const [created, replay] = await Promise.all([first, retry]);
      expect(created.statusCode).toBe(201);
      expect(replay.statusCode).toBe(201);
      expect([response(created).meta?.replay, response(replay).meta?.replay].sort()).toEqual([false, true]);
      expect(quota.calls).toEqual([{ kind: "COMMENT", authorId: "author" }]);
      expect(store.state.comments.size).toBe(1);
    } finally {
      await app.close();
    }
  });
});
