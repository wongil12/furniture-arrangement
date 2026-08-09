import { describe, expect, it } from "vitest";
import type { Principal } from "../ops/index.js";
import { MemoryIdempotencyExecutor } from "../safety/index.js";
import { MemoryFeedbackStore } from "./memory-store.js";
import { FeedbackService, buildFeedbackHeader, type FeedbackState } from "./service.js";

const owner: Principal = { userId: "owner", sessionId: "session-owner", roles: ["USER"] };
const other: Principal = { userId: "other", sessionId: "session-other", roles: ["USER"] };
let nextId = 0;
const id = () => `event-${++nextId}`;

function state(overrides: Partial<FeedbackState> = {}): FeedbackState {
  return {
    id: "feedback-1", postId: "post-1", postOwnerId: "owner", authorId: "author", kind: "COMMENT",
    receptionStatus: "OPEN", statusRevision: 0, statusChangedAtMs: 1_000, statusChangedBy: null, createdAtMs: 1_000,
    parentPublic: true, ownPublic: true, ...overrides,
  };
}

function command(overrides: Partial<Parameters<FeedbackService["updateStatus"]>[0]> = {}): Parameters<FeedbackService["updateStatus"]>[0] {
  return { principal: owner, postId: "post-1", feedbackId: "feedback-1", desiredStatus: "PLANNED", expectedStatusRevision: 0, idempotencyKey: "feedback-key-001", requestId: "req-1", ...overrides };
}

describe("TF-04 Feedback", () => {
  it("FDBK-01/02 creates the 1:1 header defaults without accepting actor/status assignment", () => {
    const header = buildFeedbackHeader({ id: "f", postId: "p", authorId: "session-author", postOwnerId: "owner", kind: "PROPOSAL", nowMs: 2_000 });
    expect(header).toMatchObject({ receptionStatus: "OPEN", statusRevision: 0, statusChangedBy: null, authorId: "session-author", kind: "PROPOSAL" });
    expect(Object.isFrozen(header)).toBe(true);
  });

  it("FDBK-04/05/14/18 updates any status, emits one event, and returns public counts without actor ID", async () => {
    nextId = 0;
    const store = new MemoryFeedbackStore([state(), state({ id: "feedback-2", receptionStatus: "ACKNOWLEDGED" })], () => 2_000, id);
    const service = new FeedbackService(store, new MemoryIdempotencyExecutor(() => 2_000));
    const result = await service.updateStatus(command());
    expect(result).toMatchObject({ replay: false, value: { result: "UPDATED", feedback: { receptionStatus: "PLANNED", statusRevision: 1, statusChangedByRole: "POST_AUTHOR" }, postFeedbackCounts: { OPEN: 0, ACKNOWLEDGED: 1, PLANNED: 1, DECLINED: 0 } } });
    expect(JSON.stringify(result)).not.toContain("owner");
    expect(store.events).toHaveLength(1);
    const reset = await service.updateStatus(command({ desiredStatus: "OPEN", expectedStatusRevision: 1, idempotencyKey: "feedback-key-002" }));
    expect(reset.value.feedback.receptionStatus).toBe("OPEN");
    expect(store.events).toHaveLength(2);
  });

  it("FDBK-06 same status with exact revision is NO_CHANGE with no event", async () => {
    const store = new MemoryFeedbackStore([state()], () => 1_000, id);
    const result = await new FeedbackService(store, new MemoryIdempotencyExecutor()).updateStatus(command({ desiredStatus: "OPEN" }));
    expect(result.value).toMatchObject({ result: "NO_CHANGE", eventId: null, feedback: { statusRevision: 0 } });
    expect(store.events).toHaveLength(0);
  });

  it("FDBK-07/17 checks stale revision before same desired status and returns only safe current state/counts", async () => {
    const store = new MemoryFeedbackStore([state({ receptionStatus: "PLANNED", statusRevision: 2, statusChangedBy: "owner" })]);
    const service = new FeedbackService(store, new MemoryIdempotencyExecutor());
    await expect(service.updateStatus(command({ desiredStatus: "PLANNED", expectedStatusRevision: 1 }))).rejects.toMatchObject({
      status: 409, code: "FEEDBACK_STATUS_REVISION_CONFLICT", safeDetails: { currentFeedback: { statusRevision: 2, statusChangedByRole: "POST_AUTHOR" } },
    });
  });

  it("FDBK-08/09 same key replay is exact and a changed payload is 409", async () => {
    const store = new MemoryFeedbackStore([state()], () => 2_000, id);
    const service = new FeedbackService(store, new MemoryIdempotencyExecutor(() => 2_000));
    const first = await service.updateStatus(command());
    const replay = await service.updateStatus(command());
    expect(replay).toEqual({ replay: true, value: first.value });
    expect(store.events).toHaveLength(1);
    await expect(service.updateStatus(command({ desiredStatus: "DECLINED" }))).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_KEY_REUSED" });
  });

  it("FDBK-10 concurrent tabs with one revision yield one success and one revision conflict", async () => {
    const store = new MemoryFeedbackStore([state()], () => 2_000, id);
    const service = new FeedbackService(store, new MemoryIdempotencyExecutor());
    const results = await Promise.allSettled([
      service.updateStatus(command({ desiredStatus: "PLANNED", idempotencyKey: "feedback-tab-one" })),
      service.updateStatus(command({ desiredStatus: "DECLINED", idempotencyKey: "feedback-tab-two" })),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected).toMatchObject({ reason: { status: 409, code: "FEEDBACK_STATUS_REVISION_CONFLICT" } });
    expect(store.events).toHaveLength(1);
  });

  it("FDBK-11/12 hidden/parent mismatch is 404 while public non-owner is 403", async () => {
    const hidden = new FeedbackService(new MemoryFeedbackStore([state({ ownPublic: false })]), new MemoryIdempotencyExecutor());
    await expect(hidden.updateStatus(command())).rejects.toMatchObject({ status: 404, code: "RESOURCE_NOT_FOUND" });
    const mismatched = new FeedbackService(new MemoryFeedbackStore([state()]), new MemoryIdempotencyExecutor());
    await expect(mismatched.updateStatus(command({ postId: "other-post" }))).rejects.toMatchObject({ status: 404 });
    await expect(mismatched.updateStatus(command({ principal: other }))).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });

  it("FDBK-13 rolls back header and event when event persistence fails", async () => {
    const store = new MemoryFeedbackStore([state()]);
    store.failEventInsert = true;
    const idempotency = new MemoryIdempotencyExecutor();
    await expect(new FeedbackService(store, idempotency).updateStatus(command())).rejects.toThrow("feedback event insert failed");
    expect(store.states.get("feedback-1")).toMatchObject({ receptionStatus: "OPEN", statusRevision: 0 });
    expect(store.events).toHaveLength(0);
    expect(idempotency.snapshot()).toHaveLength(0);
  });

  it("IDEM-07 rolls back feedback and its event when the idempotency insert fails", async () => {
    const store = new MemoryFeedbackStore([state()]);
    store.failIdempotencyInsert = true;
    await expect(new FeedbackService(store).updateStatus(command())).rejects.toThrow("idempotency insert failed");
    expect(store.states.get("feedback-1")).toMatchObject({ receptionStatus: "OPEN", statusRevision: 0 });
    expect(store.events).toHaveLength(0);
    expect(store.idempotency.size).toBe(0);
  });
});
