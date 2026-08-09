import { describe, expect, it } from "vitest";
import { SignedCursorCodec } from "./cursor.js";
import type { PublishFaultPoint } from "./fault.js";
import { MemoryTf03Store } from "./memory-store.js";
import { Tf03ApiError, type DraftDocumentV1, type Tf03Runtime } from "./model.js";
import { DraftService } from "./service.js";

const SECRET = "tf03-test-cursor-secret-at-least-32-characters";

class TestRuntime implements Tf03Runtime {
  nowMs = Date.parse("2026-08-10T00:00:00Z");
  readonly publicDisclosurePolicyVersion = 1;
  #sequence = 0;
  now = (): number => this.nowMs;
  newId = (kind: Parameters<Tf03Runtime["newId"]>[0]): string => `${kind}-${String(++this.#sequence).padStart(4, "0")}`;
}

const validDocument = (): DraftDocumentV1 => ({ snapshotSchemaVersion: 1, geometry: { version: 1, kind: "RECTANGLE", widthMm: 4_000, depthMm: 3_000 }, structures: [], furniture: [{ draftFurnitureId: "desk", name: "책상", note: null, widthMm: 1_200, depthMm: 600, placement: { xMm: 1_000, yMm: 1_200, rotation: 0 } }], publication: { title: "작업실 배치", description: "동선을 봐 주세요." } });

const make = (fault?: { point: PublishFaultPoint | null }) => {
  const store = new MemoryTf03Store();
  const runtime = new TestRuntime();
  const service = new DraftService(store, runtime, new SignedCursorCodec(SECRET), { hit: (point) => { if (fault?.point === point) throw Object.assign(new Error("injected"), { code: "08006" }); } });
  return { store, runtime, service };
};

async function expectCode(promise: Promise<unknown>, status: number, code: string): Promise<void> {
  await expect(promise).rejects.toMatchObject({ status, code });
}

describe("DraftService", () => {
  it("DRAFT-01~06 saves incomplete drafts, enforces revision/owner, and serializes concurrent PUT", async () => {
    const { store, runtime, service } = make();
    const empty = await service.create("owner-a", null, "create-0001");
    expect(empty).toMatchObject({ status: 201, replay: false, value: { state: "ACTIVE", revision: 0, validation: { publishable: false } } });
    expect((empty.value as { document?: unknown }).document).toBeDefined();
    const replay = await service.create("owner-a", null, "create-0001");
    expect(replay).toMatchObject({ status: 201, replay: true, value: { id: empty.value.id } });
    await expectCode(service.create("owner-a", validDocument(), "create-0001"), 409, "IDEMPOTENCY_KEY_REUSED");
    await expectCode(service.get("owner-b", empty.value.id), 404, "RESOURCE_NOT_FOUND");

    runtime.nowMs += 1_000;
    const incomplete = { ...validDocument(), geometry: null };
    const saved = await service.replace("owner-a", empty.value.id, 0, incomplete, "replace-001");
    expect(saved.value).toMatchObject({ revision: 1, validation: { publishable: false } });
    await expectCode(service.replace("owner-a", empty.value.id, 0, validDocument(), "replace-002"), 409, "REVISION_CONFLICT");
    expect((await service.get("owner-a", empty.value.id)).revision).toBe(1);

    const one = service.replace("owner-a", empty.value.id, 1, validDocument(), "replace-003");
    const two = service.replace("owner-a", empty.value.id, 1, validDocument(), "replace-004");
    const settled = await Promise.allSettled([one, two]);
    expect(settled.filter((item) => item.status === "fulfilled")).toHaveLength(1);
    expect(settled.filter((item) => item.status === "rejected" && item.reason instanceof Tf03ApiError && item.reason.code === "REVISION_CONFLICT")).toHaveLength(1);
    expect(store.state.drafts.get(empty.value.id)?.revision).toBe(2);
  });

  it("DRAFT-07/08/10~12 and VER-07~10 publish one immutable aggregate with idempotent terminal behavior", async () => {
    const { store, service } = make();
    const empty = await service.create("owner", null, "create-empty");
    await expectCode(service.publish("owner", empty.value.id, 0, true, "publish-bad", "req-bad"), 422, "VALIDATION_FAILED");
    expect(store.state.snapshots.size + store.state.posts.size + store.state.audits.size).toBe(0);

    const created = await service.create("owner", validDocument(), "create-valid");
    const published = await service.publish("owner", created.value.id, 0, true, "publish-key", "req-publish");
    expect(published).toMatchObject({ status: 201, replay: false, value: { result: "PUBLISHED", draftId: created.value.id } });
    expect(store.state.snapshots.size).toBe(1);
    expect(store.state.posts.size).toBe(1);
    expect(store.state.audits.size).toBe(1);
    expect(store.state.idempotency.size).toBe(3);
    const snapshotBytes = JSON.stringify([...store.state.snapshots.values()][0]);
    const replay = await service.publish("owner", created.value.id, 0, true, "publish-key", "req-other");
    expect(replay).toMatchObject({ status: 201, replay: true, value: published.value });
    const already = await service.publish("owner", created.value.id, 999, false, "publish-new", "req-new");
    expect(already).toMatchObject({ status: 200, replay: false, value: { result: "ALREADY_PUBLISHED", postId: published.value.postId } });
    expect(JSON.stringify([...store.state.snapshots.values()][0])).toBe(snapshotBytes);
    expect(store.state.snapshots.size).toBe(1);
    await expectCode(service.replace("owner", created.value.id, 0, validDocument(), "replace-pub"), 404, "RESOURCE_NOT_FOUND");
  });

  it("DRAFT-09 / FAULT-01~05 roll back every publish stage and allow same-key retry", async () => {
    const points: PublishFaultPoint[] = ["AFTER_SNAPSHOT_HEADER_INSERT", "AFTER_WALL_BATCH_INSERT", "AFTER_STRUCTURE_BATCH_INSERT", "AFTER_FURNITURE_BATCH_INSERT", "AFTER_PLACEMENT_BATCH_INSERT", "AFTER_POST_INSERT", "AFTER_DRAFT_TERMINAL_UPDATE", "BEFORE_IDEMPOTENCY_INSERT", "AFTER_IDEMPOTENCY_INSERT", "BEFORE_AUDIT_INSERT", "AFTER_AUDIT_INSERT"];
    for (const point of points) {
      const fault = { point: null as PublishFaultPoint | null };
      const { store, service } = make(fault);
      const created = await service.create("owner", validDocument(), `create-${point}`);
      const before = JSON.stringify(store.state.drafts.get(created.value.id));
      const beforeIdempotency = store.state.idempotency.size;
      fault.point = point;
      await expect(service.publish("owner", created.value.id, 0, true, "publish-fault", "req-fault")).rejects.toThrow("injected");
      expect(JSON.stringify(store.state.drafts.get(created.value.id)), point).toBe(before);
      expect(store.state.snapshots.size + store.state.posts.size + store.state.audits.size, point).toBe(0);
      expect(store.state.idempotency.size, point).toBe(beforeIdempotency);
      fault.point = null;
      const retry = await service.publish("owner", created.value.id, 0, true, "publish-fault", "req-retry");
      expect(retry.status, point).toBe(201);
      expect(store.state.snapshots.size + store.state.posts.size + store.state.audits.size, point).toBe(3);
      expect([...store.state.idempotency.values()].filter((item) => item.operation === "PUBLISH_DRAFT"), point).toHaveLength(1);
    }
  });

  it("DRAFT-13~17 freezes owner/state membership and refreshes updatedAt ordering", async () => {
    const { runtime, service } = make();
    const first = await service.create("owner", validDocument(), "create-first");
    runtime.nowMs += 1_000;
    const second = await service.create("owner", validDocument(), "create-second");
    const page1 = await service.list("owner", "ACTIVE", null, 1);
    expect(page1.data.map((item) => item.draftId)).toEqual([second.value.id]);
    expect(page1.data[0]).not.toHaveProperty("document");
    runtime.nowMs += 1_000;
    await service.replace("owner", first.value.id, 0, validDocument(), "replace-first");
    const page2 = await service.list("owner", "ACTIVE", page1.nextCursor, 1);
    expect(page2.data.map((item) => item.draftId)).toEqual([first.value.id]);
    expect((await service.list("owner", "ACTIVE", null, 1)).data.map((item) => item.draftId)).toEqual([first.value.id]);
    await expectCode(service.list("other", "ACTIVE", page1.nextCursor, 1), 400, "INVALID_CURSOR");
    const expiring = await service.list("owner", "ACTIVE", null, 1);
    runtime.nowMs += 15 * 60_000;
    await expectCode(service.list("owner", "ACTIVE", expiring.nextCursor, 1), 400, "INVALID_CURSOR");

    runtime.nowMs += 1;
    await service.publish("owner", first.value.id, 1, true, "publish-first", "req");
    const published = await service.list("owner", "PUBLISHED");
    expect(published.data[0]).toMatchObject({ kind: "PUBLISHED_DRAFT", publishedPost: { url: expect.stringContaining("/posts/") } });
    expect(published.data[0]).not.toHaveProperty("document");
  });

  it("VER-02/03 rejects unsupported writes safely", async () => {
    const { service } = make();
    await expectCode(service.create("owner", { ...validDocument(), geometry: { version: 2, kind: "ORTHOGONAL_POLYGON", vertices: [] } }, "version-key"), 422, "UNSUPPORTED_GEOMETRY_VERSION");
  });
});

export { TestRuntime, validDocument, SECRET };
