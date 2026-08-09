import Fastify, { type FastifyInstance } from "fastify";

import { startTf07WebServer, type Tf07WebServer } from "../../../web/src/server/tf07-web.js";
import { ComparisonService } from "../modules/comparison/service.js";
import { SignedCursorCodec } from "../modules/drafts/cursor.js";
import { registerTf03Routes } from "../modules/drafts/index.js";
import { MemoryTf03Store } from "../modules/drafts/memory-store.js";
import type { DraftDocumentV1, Tf03Runtime } from "../modules/drafts/model.js";
import { DraftService } from "../modules/drafts/service.js";
import { PostService } from "../modules/posts/service.js";
import { ProposalService } from "../modules/proposals/service.js";

const CURSOR_SECRET = "tf07-runtime-cursor-secret-at-least-thirty-two-characters";
const SEED_DOCUMENT: DraftDocumentV1 = Object.freeze({
  snapshotSchemaVersion: 1,
  geometry: Object.freeze({ version: 1, kind: "RECTANGLE", widthMm: 4_000, depthMm: 3_000 }),
  structures: Object.freeze([]),
  furniture: Object.freeze([Object.freeze({ draftFurnitureId: "desk", name: "책상", note: null, widthMm: 1_200, depthMm: 600, placement: Object.freeze({ xMm: 1_000, yMm: 1_200, rotation: 0 }) })]),
  publication: Object.freeze({ title: "TF-07 작업실 배치", description: "승인된 route lifecycle fixture" }),
});

class SeedRuntime implements Tf03Runtime {
  readonly publicDisclosurePolicyVersion = 1;
  #id = new Map<string, number>();
  now = (): number => Date.parse("2026-08-10T00:00:00.000Z");
  newId = (kind: Parameters<Tf03Runtime["newId"]>[0]): string => {
    const next = (this.#id.get(kind) ?? 0) + 1;
    this.#id.set(kind, next);
    return `${kind}-${String(next).padStart(4, "0")}`;
  };
}

export interface Tf07Environment {
  readonly TF07_WEB_ORIGIN: string;
  readonly TF07_API_ORIGIN: string;
  readonly TF07_DRAFT_ID: string;
  readonly TF07_POST_ID: string;
  readonly TF07_PROPOSAL_ID: string;
}

export interface Tf07ComposedRuntime {
  readonly environment: Tf07Environment;
  close(): Promise<void>;
}

type Envelope<T> = { readonly data: T };

function requireString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length === 0) throw new Error(`TF07_SEED_RESPONSE_MISSING:${name}`);
  return value;
}

async function seedRequest<T>(origin: string, path: string, init: RequestInit, expected: number): Promise<T> {
  const response = await fetch(`${origin}${path}`, init);
  if (response.status !== expected) throw new Error(`TF07_SEED_ROUTE_FAILED:${init.method ?? "GET"}:${path}:${response.status}:${await response.text()}`);
  return (await response.json() as Envelope<T>).data;
}

function createApi(): FastifyInstance {
  const store = new MemoryTf03Store();
  const runtime = new SeedRuntime();
  const cursors = new SignedCursorCodec(CURSOR_SECRET);
  const drafts = new DraftService(store, runtime, cursors);
  const posts = new PostService(store, runtime, cursors);
  const proposals = new ProposalService(store, runtime, cursors);
  const app = Fastify({ logger: false });
  registerTf03Routes(app, {
    drafts,
    posts,
    proposals,
    comparisons: new ComparisonService(store),
    requirePrincipal: () => ({ userId: "tf07-author", displayName: "TF-07 작성자" }),
  });
  return app;
}

export async function startTf07ComposedRuntime(): Promise<Tf07ComposedRuntime> {
  const api = createApi();
  let web: Tf07WebServer | null = null;
  try {
    await api.listen({ host: "127.0.0.1", port: 0 });
    const addresses = api.addresses();
    const address = addresses.at(0);
    if (!address || typeof address === "string") throw new Error("TF07_API_LISTEN_ADDRESS_UNAVAILABLE");
    const apiOrigin = `http://127.0.0.1:${address.port}`;
    const contentType = { "content-type": "application/json" };
    const editableDraft = await seedRequest<{ readonly id: string }>(apiOrigin, "/api/v1/drafts", { method: "POST", headers: { ...contentType, "idempotency-key": "tf07-seed-editor" }, body: JSON.stringify({ document: SEED_DOCUMENT }) }, 201);
    const draftId = requireString(editableDraft.id, "draftId");
    const publishableDraft = await seedRequest<{ readonly id: string }>(apiOrigin, "/api/v1/drafts", { method: "POST", headers: { ...contentType, "idempotency-key": "tf07-seed-draft" }, body: JSON.stringify({ document: SEED_DOCUMENT }) }, 201);
    const publishableDraftId = requireString(publishableDraft.id, "publishableDraftId");
    const publish = await seedRequest<{ readonly postId: string }>(apiOrigin, `/api/v1/drafts/${publishableDraftId}/publish`, { method: "POST", headers: { ...contentType, "idempotency-key": "tf07-seed-publish" }, body: JSON.stringify({ expectedRevision: 0, publicDisclosureAcknowledged: true }) }, 201);
    const postId = requireString(publish.postId, "postId");
    const post = await seedRequest<{ readonly snapshot: { readonly id: string; readonly furniture: readonly { readonly snapshotFurnitureId: string }[] } }>(apiOrigin, `/api/v1/posts/${postId}`, { method: "GET" }, 200);
    const snapshotId = requireString(post.snapshot?.id, "snapshotId");
    const furnitureId = requireString(post.snapshot?.furniture[0]?.snapshotFurnitureId, "snapshotFurnitureId");
    const proposal = await seedRequest<{ readonly proposalId: string }>(apiOrigin, `/api/v1/posts/${postId}/proposals`, { method: "POST", headers: { ...contentType, "idempotency-key": "tf07-seed-proposal" }, body: JSON.stringify({ baseLayoutSnapshotId: snapshotId, description: "책상을 오른쪽으로 옮긴 제안입니다.", placements: [{ snapshotFurnitureId: furnitureId, xMm: 1_300, yMm: 1_200, rotation: 90 }], publicDisclosureAcknowledged: true, unchangedProposalAcknowledged: false }) }, 201);
    const proposalId = requireString(proposal.proposalId, "proposalId");
    web = await startTf07WebServer({ draftId, postId, proposalId });
    const environment: Tf07Environment = Object.freeze({ TF07_WEB_ORIGIN: web.origin, TF07_API_ORIGIN: apiOrigin, TF07_DRAFT_ID: draftId, TF07_POST_ID: postId, TF07_PROPOSAL_ID: proposalId });
    return Object.freeze({ environment, close: async () => { await web?.close(); await api.close(); } });
  } catch (error) {
    await web?.close();
    await api.close();
    throw error;
  }
}

export async function verifyTf07ComposedRuntime(): Promise<number> {
  const runtime = await startTf07ComposedRuntime();
  let assertions = 0;
  let closed = false;
  const values = runtime.environment;
  try {
    for (const [name, value] of Object.entries(values)) {
      if (!value) throw new Error(`TF07_ENVIRONMENT_EMPTY:${name}`);
      assertions += 1;
    }
    const draft = await fetch(`${values.TF07_API_ORIGIN}/api/v1/drafts/${values.TF07_DRAFT_ID}`);
    if (draft.status !== 200 || (await draft.json() as Envelope<{ readonly state: string }>).data.state !== "ACTIVE") throw new Error("TF07_VERIFY_EDITABLE_DRAFT_UNAVAILABLE");
    assertions += 1;
    const post = await fetch(`${values.TF07_API_ORIGIN}/api/v1/posts/${values.TF07_POST_ID}`);
    if (post.status !== 200) throw new Error(`TF07_VERIFY_POST_STATUS:${post.status}`);
    assertions += 1;
    const proposal = await fetch(`${values.TF07_API_ORIGIN}/api/v1/posts/${values.TF07_POST_ID}/proposals/${values.TF07_PROPOSAL_ID}`);
    if (proposal.status !== 200) throw new Error(`TF07_VERIFY_PROPOSAL_STATUS:${proposal.status}`);
    assertions += 1;
    const page = await fetch(`${values.TF07_WEB_ORIGIN}/posts/${values.TF07_POST_ID}/proposals/${values.TF07_PROPOSAL_ID}/comparison`);
    if (page.status !== 200 || !(await page.text()).includes("가구 변경 목록")) throw new Error("TF07_VERIFY_WEB_COMPARISON_UNAVAILABLE");
    assertions += 1;
    const editor = await fetch(`${values.TF07_WEB_ORIGIN}/drafts/${values.TF07_DRAFT_ID}`);
    if (editor.status !== 200 || !(await editor.text()).includes("책상 삭제")) throw new Error("TF07_VERIFY_WEB_EDITOR_UNAVAILABLE");
    assertions += 1;
    await runtime.close();
    closed = true;
    const released = await Promise.all([values.TF07_API_ORIGIN, values.TF07_WEB_ORIGIN].map(async (origin) => {
      try { await fetch(origin); return false; } catch { return true; }
    }));
    if (!released[0]) throw new Error("TF07_VERIFY_API_PORT_NOT_RELEASED");
    if (!released[1]) throw new Error("TF07_VERIFY_WEB_PORT_NOT_RELEASED");
    assertions += 2;
  } finally {
    if (!closed) await runtime.close();
  }
  return assertions;
}
