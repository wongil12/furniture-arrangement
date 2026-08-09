import { DraftResponseSchema } from "@furniture-arrangement/contracts/browser";

import { matchAppRoute } from "../../../app/routes.js";
import { shellFailure } from "../../../app/shell-state.js";
import {
  AUTH_RECOVERY_MAX_BYTES,
  AUTH_RECOVERY_STORAGE_KEY,
  AUTH_RECOVERY_TTL_MS,
  AuthRecoveryStore,
  authenticatedActionFromRecovery,
  type RecoveryStorage,
} from "../../../features/auth/recovery-store.js";
import { authReducer, createRecoveryContext, initialAuthState } from "../../../features/auth/state.js";
import { loginHref, safeReturnTo } from "../../../features/auth/return-to.js";
import { BrowserApiClient, csrfTokenFromCookie } from "../client.js";
import { IdempotencyIntentManager } from "../idempotency.js";
import type { ApiErrorEnvelope, ApiFailure, ApiObservation, JsonValue } from "../types.js";
import { createMockFetch, type MockReply } from "./mock-fetch.js";

let assertions = 0;

function assert(condition: unknown, message: string): asserts condition {
  assertions += 1;
  if (!condition) throw new Error(`TF-05 verification failed: ${message}`);
}

function errorEnvelope(code: string, details?: Readonly<Record<string, unknown>>): ApiErrorEnvelope {
  return {
    error: {
      code,
      message: "server-safe-message",
      requestId: `req-${code.toLowerCase()}`,
      ...(details ? { details } : {}),
    },
  };
}

class MemoryRecoveryStorage implements RecoveryStorage {
  readonly #values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.#values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.#values.set(key, value);
  }

  removeItem(key: string): void {
    this.#values.delete(key);
  }
}

const validDraftResponse = {
  data: {
    id: "draft-1",
    state: "ACTIVE",
    revision: 0,
    document: {
      snapshotSchemaVersion: 1,
      geometry: { version: 1, kind: "RECTANGLE", widthMm: 4_000, depthMm: 3_000 },
      structures: [],
      furniture: [],
      publication: { title: "", description: "" },
    },
    validation: {
      publishable: false,
      issues: [{ path: "document.furniture", code: "FURNITURE_REQUIRED", severity: "ERROR" }],
      conflicts: [],
    },
    createdAt: "2026-08-10T01:00:00Z",
    updatedAt: "2026-08-10T01:00:00Z",
  },
  meta: { requestId: "req-success" },
} as const;

async function verifyDecodeAndSafeObservation(): Promise<void> {
  const observations: ApiObservation[] = [];
  const mock = createMockFetch([
    { status: 200, body: validDraftResponse },
    { status: 200, body: { ...validDraftResponse, data: { ...validDraftResponse.data, revision: Number.MAX_SAFE_INTEGER + 1 } } },
    { status: 200, body: { ...validDraftResponse, data: { ...validDraftResponse.data, document: { ...validDraftResponse.data.document, geometry: { version: 2, kind: "ORTHOGONAL_POLYGON", vertices: [] } } } }, headers: { "X-Request-Id": "req-version" } },
  ]);
  const client = new BrowserApiClient({ fetch: mock.fetch, observe: (event) => observations.push(event) });
  const spec = { operation: "GET_DRAFT", routeTemplate: "/drafts/{draftId}", path: "/api/v1/drafts/draft-1", schema: DraftResponseSchema } as const;
  const success = await client.request(spec);
  assert(success.ok && success.requestId === "req-success", "valid response should decode with requestId");
  const unsafe = await client.request(spec);
  assert(!unsafe.ok && unsafe.kind === "malformed_response", "unsafe revision should fail runtime decoding");
  const version = await client.request(spec);
  assert(!version.ok && version.kind === "unsupported_geometry" && version.requestId === "req-version", "unknown geometry should have a safe version failure");
  assert(observations.length === 2 && observations.every((event) => event.routeTemplate === "/drafts/{draftId}"), "decode observations should use route templates only");
  assert(!JSON.stringify(observations).includes("vertices"), "observability must not contain response bodies");
}

async function verifyHttpRecoveryMatrix(): Promise<void> {
  const matrix: readonly { status: number; code: string; kind: ApiFailure["kind"]; action: ApiFailure["action"]; headers?: Record<string, string> }[] = [
    { status: 401, code: "AUTHENTICATION_REQUIRED", kind: "authentication_required", action: "login" },
    { status: 403, code: "CSRF_VALIDATION_FAILED", kind: "csrf_invalid", action: "refresh_session" },
    { status: 403, code: "FORBIDDEN", kind: "forbidden", action: "dismiss" },
    { status: 404, code: "RESOURCE_NOT_FOUND", kind: "access_unavailable", action: "retry" },
    { status: 409, code: "REVISION_CONFLICT", kind: "conflict", action: "reload_latest" },
    { status: 409, code: "IDEMPOTENCY_KEY_REUSED", kind: "conflict", action: "edit_input" },
    { status: 422, code: "VALIDATION_FAILED", kind: "validation", action: "edit_input" },
    { status: 429, code: "RATE_LIMITED", kind: "rate_limited", action: "wait_and_retry", headers: { "Retry-After": "30" } },
    { status: 503, code: "SAFETY_DEPENDENCY_UNAVAILABLE", kind: "service_unavailable", action: "retry" },
  ];
  const replies: MockReply[] = matrix.map((item) => ({
    status: item.status,
    body: errorEnvelope(item.code, item.status === 409 ? { currentRevision: 3 } : undefined),
    ...(item.headers === undefined ? {} : { headers: item.headers }),
  }));
  const mock = createMockFetch(replies);
  const client = new BrowserApiClient({ fetch: mock.fetch, csrfToken: () => "csrf-test" });
  for (const expected of matrix) {
    const result = await client.request({ operation: "SAVE_DRAFT", routeTemplate: "/drafts/{draftId}", path: "/api/v1/drafts/draft-1", method: "PUT", schema: DraftResponseSchema, body: { expectedRevision: 2 } });
    assert(!result.ok && result.kind === expected.kind && result.action === expected.action && result.preserveInput, `${expected.status} should map to ${expected.kind}`);
    if (!result.ok && expected.status === 404) assert(result.message === "찾을 수 없거나 접근할 수 없습니다.", "404 must use the merged existence-hiding message");
    if (!result.ok && expected.status === 429) assert(result.retryAfterSeconds === 30, "429 should parse Retry-After");
  }
  assert(mock.calls.every((call) => call.headers["x-csrf-token"] === "csrf-test" && call.credentials === "same-origin"), "unsafe calls should use same-origin credentials and CSRF");
}

async function verifyCsrfAndNetworkFailure(): Promise<void> {
  assert(csrfTokenFromCookie("theme=dark; __Host-csrf=token%20value") === "token value", "CSRF cookie should be decoded without reading session cookies");
  assert(csrfTokenFromCookie("theme=dark") === null, "missing CSRF cookie should be explicit");
  const noCall = createMockFetch([]);
  const noCsrf = new BrowserApiClient({ fetch: noCall.fetch });
  const blocked = await noCsrf.request({ operation: "SAVE_DRAFT", routeTemplate: "/drafts/{draftId}", path: "/api/v1/drafts/draft-1", method: "PUT", schema: DraftResponseSchema, body: { expectedRevision: 0 } });
  assert(!blocked.ok && blocked.kind === "csrf_invalid" && noCall.calls.length === 0, "missing CSRF should fail before transport");

  const rejected = createMockFetch([{ status: 0, reject: new Error("synthetic-network-secret") }]);
  const client = new BrowserApiClient({ fetch: rejected.fetch });
  const result = await client.request({ operation: "GET_DRAFT", routeTemplate: "/drafts/{draftId}", path: "/api/v1/drafts/draft-1", schema: DraftResponseSchema });
  assert(!result.ok && result.kind === "network" && !result.message.includes("secret"), "network details must stay out of safe UI");

  let escaped = false;
  try {
    await client.request({ operation: "GET_DRAFT", routeTemplate: "/drafts/{draftId}", path: "/api/v1/../../outside", schema: DraftResponseSchema });
  } catch (error) {
    escaped = error instanceof TypeError;
  }
  assert(escaped, "API paths must not escape the same-origin base path");
}

async function verifyIdempotencyLifecycle(): Promise<void> {
  const keys = ["intent-key-0001", "intent-key-0002"];
  const manager = new IdempotencyIntentManager(() => keys.shift()!);
  const mutable = { expectedRevision: 2, document: { title: "before", items: [1, 2] } };
  const intent = manager.create("SAVE_DRAFT", mutable);
  mutable.document.title = "after";
  mutable.document.items.push(3);
  assert((intent.payload.document as { readonly title: string }).title === "before", "intent must retain its immutable payload snapshot");
  assert(Object.isFrozen(intent.payload) && Object.isFrozen(intent.payload.document), "intent snapshot should be recursively frozen");

  const mock = createMockFetch([{ status: 200, body: validDraftResponse }, { status: 200, body: validDraftResponse }]);
  const client = new BrowserApiClient({ fetch: mock.fetch, csrfToken: () => "csrf-test" });
  const spec = { operation: "SAVE_DRAFT", routeTemplate: "/drafts/{draftId}", path: "/api/v1/drafts/draft-1", method: "PUT", schema: DraftResponseSchema, intent } as const;
  await client.request(spec);
  await client.request({ ...spec, intent: manager.retry(intent) });
  assert(mock.calls[0]!.headers["idempotency-key"] === mock.calls[1]!.headers["idempotency-key"], "network retry should reuse the same key");
  assert(mock.calls[0]!.body === mock.calls[1]!.body && !mock.calls[0]!.body!.includes("after"), "network retry should reuse the same immutable body");
  let mismatch = false;
  try {
    await client.request({ ...spec, operation: "PUBLISH_DRAFT" });
  } catch (error) {
    mismatch = error instanceof TypeError;
  }
  assert(mismatch, "an intent must not be reused for a different operation");
  const next = manager.create("SAVE_DRAFT", { expectedRevision: 3 });
  assert(next.key !== intent.key, "a new user intent should receive a new key");
}

function verifyAuthAndRouteRecovery(): void {
  const origin = "https://furniture.example";
  assert(safeReturnTo("/drafts/draft-1?panel=furniture", origin) === "/drafts/draft-1?panel=furniture", "same-origin app route should be retained");
  assert(safeReturnTo("https://evil.example/posts/post-1", origin) === null, "external returnTo should be rejected");
  assert(safeReturnTo("//evil.example/posts/post-1", origin) === null, "protocol-relative returnTo should be rejected");
  assert(loginHref("/auth/login", "/posts/post-1", origin) === "/auth/login?returnTo=%2Fposts%2Fpost-1", "login URL should encode a safe returnTo");

  const source = { body: "입력을 유지합니다" };
  const recovery = createRecoveryContext("/posts/post-1", origin, "CREATE_COMMENT", source);
  source.body = "changed";
  let state = authReducer(initialAuthState, { type: "SESSION_EXPIRED", recovery });
  assert(state.status === "session_expired" && (state.recovery.input as { readonly body: string }).body === "입력을 유지합니다", "session expiry should preserve an immutable input snapshot");
  state = authReducer(state, { type: "LOGIN_STARTED" });
  assert(state.status === "login_pending", "login recovery should enter pending state");
  state = authReducer(state, { type: "LOGIN_FAILED", message: "로그인하지 못했습니다." });
  assert(state.status === "recovery_failed" && state.recovery.returnTo === "/posts/post-1", "failed login should keep recovery context");

  const navigationStorage = new MemoryRecoveryStorage();
  const isolatedTabStorage = new MemoryRecoveryStorage();
  const time = { value: 1_800_000_000_000 };
  let recoveryHandleSequence = 0;
  const store = new AuthRecoveryStore({
    storage: navigationStorage,
    origin,
    handle: () => `recovery-handle-${String(++recoveryHandleSequence).padStart(4, "0")}`,
    now: () => time.value,
  });
  const commentInput = { body: "로그인 뒤 복원할 비공개 입력" };
  const stored = store.persist(createRecoveryContext("/posts/post-1?composer=comment", origin, "CREATE_COMMENT", commentInput));
  assert(stored.ok, "same-window login recovery should persist in session storage");
  if (!stored.ok) throw new Error("unreachable recovery persistence failure");
  commentInput.body = "changed after persistence";
  const href = loginHref("/auth/login", "/posts/post-1?composer=comment", origin, stored.handle);
  assert(href.includes(`recovery=${stored.handle}`) && !href.includes("CREATE_COMMENT") && !href.includes("%EB%B9%84%EA%B3%B5%EA%B0%9C"), "login URL should contain only the opaque recovery handle, never action or input");

  const callbackStore = new AuthRecoveryStore({ storage: navigationStorage, origin, now: () => time.value });
  const consumed = callbackStore.consume(stored.handle);
  state = authReducer(state, authenticatedActionFromRecovery(consumed));
  assert(state.status === "recovery_ready", "authenticated callback should expose exactly one recovered action");
  assert(
    state.status === "recovery_ready"
      && state.recovery.returnTo === "/posts/post-1?composer=comment"
      && state.recovery.intendedAction === "CREATE_COMMENT"
      && (state.recovery.input as { readonly body: string }).body === "로그인 뒤 복원할 비공개 입력",
    "authenticated recovery should restore route, action, and immutable input",
  );
  assert(state.status === "recovery_ready" && Object.isFrozen(state.recovery.input) && Object.getPrototypeOf(state.recovery.input) === null, "restored normal input should be a frozen null-prototype clone");
  state = authReducer(state, { type: "RECOVERY_CONSUMED" });
  assert(state.status === "authenticated", "recovery replay state should be cleared after the action is taken");
  assert(callbackStore.consume(stored.handle).status === "empty", "a consumed recovery handle must not replay");

  const expiring = store.persist(createRecoveryContext("/drafts/draft-1", origin, "SAVE_DRAFT", { expectedRevision: 2 }));
  assert(expiring.ok, "expiry fixture should persist");
  if (!expiring.ok) throw new Error("unreachable expiry persistence failure");
  time.value += AUTH_RECOVERY_TTL_MS + 1;
  assert(callbackStore.consume(expiring.handle).status === "expired" && callbackStore.consume(expiring.handle).status === "empty", "expired recovery should fail closed and be removed once");
  time.value -= AUTH_RECOVERY_TTL_MS + 1;

  navigationStorage.setItem(AUTH_RECOVERY_STORAGE_KEY, "{corrupted");
  assert(callbackStore.consume("recovery-handle-9999").status === "invalid" && navigationStorage.getItem(AUTH_RECOVERY_STORAGE_KEY) === null, "corrupted recovery should be removed before parsing and never replayed");

  const corruptedInputFixtures = [
    ["own __proto__", '{"__proto__":{"polluted":true}}'],
    ["own constructor", '{"constructor":{"prototype":{"polluted":true}}}'],
    ["own prototype", '{"prototype":{"polluted":true}}'],
    ["nested dangerous key", '{"safe":{"__proto__":{"polluted":true}}}'],
    ["array dangerous key", '[{"constructor":{"prototype":{"polluted":true}}}]'],
    ["getter-like serialized key", '{"__defineGetter__":{"polluted":true}}'],
    ["nested array getter-like key", '{"items":[{"__lookupSetter__":"polluted"}]}'],
  ] as const;
  let uncaughtCorruptionErrors = 0;
  for (const [name, inputJson] of corruptedInputFixtures) {
    const fixture = store.persist(createRecoveryContext("/posts/post-1", origin, "CREATE_COMMENT", { body: "seed" }));
    if (!fixture.ok) throw new Error(`unable to stage ${name}`);
    const fixtureRaw = navigationStorage.getItem(AUTH_RECOVERY_STORAGE_KEY);
    if (fixtureRaw === null) throw new Error(`missing ${name}`);
    const fixtureRecord = JSON.parse(fixtureRaw) as { context: { input: unknown } };
    fixtureRecord.context.input = JSON.parse(inputJson) as unknown;
    navigationStorage.setItem(AUTH_RECOVERY_STORAGE_KEY, JSON.stringify(fixtureRecord));
    let status = "uncaught";
    try {
      status = callbackStore.consume(fixture.handle).status;
    } catch {
      uncaughtCorruptionErrors += 1;
    }
    assert(status === "invalid", `${name} corruption should converge on typed invalid`);
    assert(navigationStorage.getItem(AUTH_RECOVERY_STORAGE_KEY) === null && callbackStore.consume(fixture.handle).status === "empty", `${name} corruption should be removed exactly once`);
  }
  assert(uncaughtCorruptionErrors === 0, "all valid-JSON corruption fixtures should have zero uncaught errors");
  assert(({} as { polluted?: boolean }).polluted === undefined, "corruption fixtures must not pollute Object.prototype");

  const nullPrototypeInput = Object.create(null) as Record<string, JsonValue>;
  const nullPrototypeNested = Object.create(null) as Record<string, JsonValue>;
  nullPrototypeNested.value = "safe";
  nullPrototypeInput.body = "null prototype input";
  nullPrototypeInput.nested = nullPrototypeNested;
  const nullPrototypeStored = store.persist({ returnTo: "/posts/post-1", intendedAction: "CREATE_COMMENT", input: nullPrototypeInput });
  assert(nullPrototypeStored.ok, "safe null-prototype input should persist");
  if (!nullPrototypeStored.ok) throw new Error("unreachable null-prototype persistence failure");
  const nullPrototypeRestored = callbackStore.consume(nullPrototypeStored.handle);
  assert(
    nullPrototypeRestored.status === "restored"
      && Object.getPrototypeOf(nullPrototypeRestored.recovery.input) === null
      && Object.isFrozen(nullPrototypeRestored.recovery.input)
      && Object.isFrozen((nullPrototypeRestored.recovery.input as { readonly nested: JsonValue }).nested),
    "safe null-prototype input should restore as a recursively frozen null-prototype clone",
  );

  const abnormalPrototypeInput = Object.create({ polluted: true }) as Record<string, JsonValue>;
  abnormalPrototypeInput.body = "unsafe prototype";
  const abnormalPrototypeResult = store.persist({ returnTo: "/posts/post-1", intendedAction: "CREATE_COMMENT", input: abnormalPrototypeInput });
  assert(!abnormalPrototypeResult.ok && abnormalPrototypeResult.reason === "invalid", "non-standard object prototypes should fail closed during persistence");

  let getterReads = 0;
  const getterInput: Record<string, JsonValue> = {};
  Object.defineProperty(getterInput, "body", { enumerable: true, get: () => { getterReads += 1; return "secret"; } });
  const getterResult = store.persist({ returnTo: "/posts/post-1", intendedAction: "CREATE_COMMENT", input: getterInput });
  const getterArray: JsonValue[] = ["seed"];
  Object.defineProperty(getterArray, "0", { enumerable: true, get: () => { getterReads += 1; return "secret"; } });
  const arrayGetterResult = store.persist({ returnTo: "/posts/post-1", intendedAction: "CREATE_COMMENT", input: getterArray });
  assert(!getterResult.ok && getterResult.reason === "invalid" && !arrayGetterResult.ok && arrayGetterResult.reason === "invalid" && getterReads === 0, "object and array accessors should be rejected without invoking getters");

  const tabBound = store.persist(createRecoveryContext("/posts/post-1", origin, "START_PROPOSAL", { sourcePostId: "post-1" }));
  assert(tabBound.ok, "tab isolation fixture should persist");
  if (!tabBound.ok) throw new Error("unreachable tab persistence failure");
  const otherTab = new AuthRecoveryStore({ storage: isolatedTabStorage, origin, now: () => time.value });
  assert(otherTab.consume(tabBound.handle).status === "empty", "another tab must not receive sessionStorage recovery state");
  const freshBrowserSession = new AuthRecoveryStore({ storage: new MemoryRecoveryStorage(), origin, now: () => time.value });
  assert(freshBrowserSession.consume(tabBound.handle).status === "empty", "a new browser session must not inherit prior recovery state");
  assert(callbackStore.consume(tabBound.handle).status === "restored", "the originating same-window session should retain its recovery state");

  const unknownAction = store.persist(createRecoveryContext("/posts/post-1", origin, "CREATE_COMMENT", { body: "safe" }));
  assert(unknownAction.ok, "action-corruption fixture should persist");
  if (!unknownAction.ok) throw new Error("unreachable action persistence failure");
  const raw = navigationStorage.getItem(AUTH_RECOVERY_STORAGE_KEY);
  if (raw === null) throw new Error("missing action-corruption fixture");
  const tampered = JSON.parse(raw) as { context: { intendedAction: string } };
  tampered.context.intendedAction = "EXECUTE_ARBITRARY_ACTION";
  navigationStorage.setItem(AUTH_RECOVERY_STORAGE_KEY, JSON.stringify(tampered));
  assert(callbackStore.consume(unknownAction.handle).status === "invalid", "unknown actions must not cross the authentication boundary");

  const oversized = store.persist(createRecoveryContext("/drafts/draft-1", origin, "SAVE_DRAFT", { body: "x".repeat(AUTH_RECOVERY_MAX_BYTES) }));
  assert(!oversized.ok && oversized.reason === "too_large" && navigationStorage.getItem(AUTH_RECOVERY_STORAGE_KEY) === null, "oversized recovery payloads must fail before storage");

  const noRecoveryState = authReducer(initialAuthState, authenticatedActionFromRecovery({ status: "empty" }));
  assert(noRecoveryState.status === "authenticated", "fresh authenticated sessions must not inherit prior recovery state");

  const route = matchAppRoute("/posts/post-1/proposals/proposal-1/comparison");
  assert(route.id === "proposal_comparison" && route.params.postId === "post-1" && !route.requiresAuthentication, "nested public comparison route should match");
  const unavailableRoute = matchAppRoute("/unknown/private-resource");
  assert(unavailableRoute.id === "access_unavailable", "unknown route should converge on access unavailable");
  const shell = shellFailure(route, { ok: false, kind: "access_unavailable", code: "RESOURCE_NOT_FOUND", message: "hidden state", action: "retry", preserveInput: true, requestId: "req-404" });
  assert(shell.status === "access_unavailable" && shell.message === "찾을 수 없거나 접근할 수 없습니다.", "shell must not expose the reason for 404");
}

export async function runTf05Verification(): Promise<{ readonly assertions: number; readonly status: "PASS" }> {
  await verifyDecodeAndSafeObservation();
  await verifyHttpRecoveryMatrix();
  await verifyCsrfAndNetworkFailure();
  await verifyIdempotencyLifecycle();
  verifyAuthAndRouteRecovery();
  return Object.freeze({ assertions, status: "PASS" });
}

void runTf05Verification().then((result) => {
  console.log(JSON.stringify({ suite: "TF-05 browser contract/auth recovery", ...result }));
});
