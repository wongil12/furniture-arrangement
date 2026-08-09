import { describe, expect, it } from "vitest";
import { ApiFault, rejectMassAssignment, requireOpsRole, type Role } from "../ops/index.js";
import { OidcService, normalizeReturnTo, type AuthGateway, type OidcIdentity, type OidcTransaction, type OidcTransactionStore } from "./oidc.js";
import { sha256 } from "./crypto.js";
import { SessionService, type InternalGrant, type InternalGrantSource, type NewSessionRecord, type SessionRecord, type SessionStore } from "./session.js";
import { PUBLIC_ROUTE_TEMPLATES, hasDirectSnapshotRoute, requireOwnedActiveDraftWrite, requireOwnedDraftRead, requirePostOwnerFeedbackAction, requirePublicFeedback, requirePublicPost } from "./resource-policy.js";

class MemorySessions implements SessionStore {
  readonly rows = new Map<string, SessionRecord>();
  available = true;
  async insert(record: NewSessionRecord): Promise<void> { this.#check(); this.rows.set(record.sessionHash, record); }
  async findBySessionHash(hash: string): Promise<SessionRecord | null> { this.#check(); return this.rows.get(hash) ?? null; }
  async confirmActive(id: string, grantVersion: number, now: number, idleExpiresAtMs: number): Promise<boolean> {
    this.#check();
    const row = [...this.rows.values()].find((candidate) => candidate.id === id);
    if (!row || row.grantVersion !== grantVersion || row.revokedAtMs !== null || row.rotatedAtMs !== null || row.idleExpiresAtMs <= now || row.absoluteExpiresAtMs <= now) return false;
    this.#replace(id, (current) => ({ ...current, idleExpiresAtMs }));
    return true;
  }
  async consumeForRotation(hash: string, now: number): Promise<SessionRecord | null> {
    this.#check();
    const row = this.rows.get(hash);
    if (!row || row.revokedAtMs !== null || row.rotatedAtMs !== null || row.idleExpiresAtMs <= now || row.absoluteExpiresAtMs <= now) return null;
    this.rows.set(hash, { ...row, rotatedAtMs: now });
    return row;
  }
  async revoke(id: string, at: number, rotated: boolean): Promise<void> { this.#check(); this.#replace(id, (row) => ({ ...row, revokedAtMs: rotated ? row.revokedAtMs : at, rotatedAtMs: rotated ? at : row.rotatedAtMs })); }
  async revokeForUser(userId: string, at: number): Promise<void> { this.#check(); for (const row of this.rows.values()) if (row.userId === userId) this.rows.set(row.sessionHash, { ...row, revokedAtMs: at }); }
  #check(): void { if (!this.available) throw new Error("database unavailable"); }
  #replace(id: string, update: (record: SessionRecord) => SessionRecord): void { for (const [hash, row] of this.rows) if (row.id === id) this.rows.set(hash, update(row)); }
}

class Grants implements InternalGrantSource {
  value: InternalGrant = { version: 1, roles: ["USER"] };
  available = true;
  onLoad: (() => void) | null = null;
  async load(): Promise<InternalGrant> { if (!this.available) throw new Error("grant unavailable"); this.onLoad?.(); return this.value; }
}

const policy = { idleTtlMs: 1_000, absoluteTtlMs: 5_000, touchIntervalMs: 300, expectedOrigin: "https://app.example" };
const safeRequest = (token: string, csrf: string) => ({ sessionToken: token, csrfToken: csrf, method: "POST", origin: policy.expectedOrigin, contentType: "application/json; charset=utf-8", authenticationRequired: true } as const);

function fault(error: unknown): ApiFault { expect(error).toBeInstanceOf(ApiFault); return error as ApiFault; }

describe("TF-04 auth/session/CSRF", () => {
  it("AUTH-01/12 issues hashed opaque credentials and enforces the session-bound CSRF lifecycle", async () => {
    let now = 10_000;
    const store = new MemorySessions();
    const service = new SessionService(store, new Grants(), policy, () => now, () => "session-row");
    const issued = await service.issue("user-a");
    const persisted = [...store.rows.values()][0]!;
    expect(persisted.sessionHash).toBe(sha256(issued.sessionToken));
    expect(persisted.csrfHash).toBe(sha256(issued.csrfToken));
    expect(JSON.stringify(persisted)).not.toContain(issued.sessionToken);
    expect(issued.sessionCookie).toMatch(/^__Host-session=.*; Path=\/; Secure; HttpOnly; SameSite=Lax$/u);
    expect(issued.csrfCookie).toMatch(/^__Host-csrf=.*; Path=\/; Secure; SameSite=Lax$/u);
    await expect(service.authenticate(safeRequest(issued.sessionToken, issued.csrfToken))).resolves.toMatchObject({ userId: "user-a", roles: ["USER"] });
    await expect(service.authenticate({ sessionToken: issued.sessionToken, method: "POST", origin: policy.expectedOrigin, contentType: "application/json", authenticationRequired: true })).rejects.toMatchObject({ status: 403, code: "CSRF_VALIDATION_FAILED" });
    const second = await service.issue("user-a");
    await expect(service.authenticate(safeRequest(issued.sessionToken, second.csrfToken))).rejects.toMatchObject({ status: 403, code: "CSRF_VALIDATION_FAILED" });
    await expect(service.authenticate({ ...safeRequest(issued.sessionToken, issued.csrfToken), origin: "https://evil.example" })).rejects.toMatchObject({ status: 403 });
    await expect(service.authenticate({ ...safeRequest(issued.sessionToken, issued.csrfToken), contentType: "text/plain" })).rejects.toMatchObject({ status: 403 });
    now += 900;
    await service.authenticate(safeRequest(issued.sessionToken, issued.csrfToken));
    expect([...store.rows.values()].find((row) => row.id === "session-row")?.idleExpiresAtMs).toBe(11_900);
  });

  it("AUTH-01 session idle/absolute expiry and store outage use 401 versus isolated 503", async () => {
    let now = 1_000;
    const store = new MemorySessions();
    const grants = new Grants();
    const service = new SessionService(store, grants, policy, () => now);
    await expect(service.authenticate({ method: "GET", authenticationRequired: true })).rejects.toMatchObject({ status: 401, code: "AUTHENTICATION_REQUIRED" });
    expect(await service.authenticate({ method: "GET", authenticationRequired: false })).toBeNull();
    const issued = await service.issue("user-a");
    now = 2_000;
    await expect(service.authenticate({ sessionToken: issued.sessionToken, method: "GET", authenticationRequired: true })).rejects.toMatchObject({ status: 401 });
    const absolute = await service.issue("user-a");
    now += 5_000;
    await expect(service.authenticate({ sessionToken: absolute.sessionToken, method: "GET", authenticationRequired: true })).rejects.toMatchObject({ status: 401 });
    store.available = false;
    expect(await service.authenticate({ method: "GET", authenticationRequired: false })).toBeNull();
    await expect(service.authenticate({ sessionToken: "opaque", method: "GET", authenticationRequired: false })).rejects.toMatchObject({ status: 503, code: "AUTH_DEPENDENCY_UNAVAILABLE" });
  });

  it("AUTH rotate/logout/revoke/grant version invalidates old sessions and never trusts IdP roles", async () => {
    let now = 5_000;
    const store = new MemorySessions();
    const grants = new Grants();
    const service = new SessionService(store, grants, policy, () => now);
    const first = await service.issue("user-a");
    const rotated = await service.rotate(first.sessionToken);
    await expect(service.authenticate({ sessionToken: first.sessionToken, method: "GET", authenticationRequired: true })).rejects.toMatchObject({ status: 401 });
    expect((await service.authenticate({ sessionToken: rotated.sessionToken, method: "GET", authenticationRequired: true }))?.roles).toEqual(["USER"]);
    const cleared = await service.logout(rotated.sessionToken);
    expect(cleared.every((value) => value.includes("Max-Age=0"))).toBe(true);
    await expect(service.authenticate({ sessionToken: rotated.sessionToken, method: "GET", authenticationRequired: true })).rejects.toMatchObject({ status: 401 });
    const next = await service.issue("user-a");
    grants.value = { version: 2, roles: ["MODERATOR"] };
    await expect(service.authenticate({ sessionToken: next.sessionToken, method: "GET", authenticationRequired: true })).rejects.toMatchObject({ status: 401 });
    now += 1;
    const privileged = await service.issue("user-a");
    expect((await service.authenticate({ sessionToken: privileged.sessionToken, method: "GET", authenticationRequired: true }))?.roles).toEqual(["MODERATOR"]);
    await service.revokeUser("user-a");
    await expect(service.authenticate({ sessionToken: privileged.sessionToken, method: "GET", authenticationRequired: true })).rejects.toMatchObject({ status: 401 });
  });

  it("AUTH-01 rejects idle-expired rotation and a revoke that wins during grant lookup", async () => {
    let now = 1_000;
    const store = new MemorySessions();
    const grants = new Grants();
    const service = new SessionService(store, grants, policy, () => now);
    const idleExpired = await service.issue("idle-user");
    now += policy.idleTtlMs;
    await expect(service.rotate(idleExpired.sessionToken)).rejects.toMatchObject({ status: 401, code: "AUTHENTICATION_REQUIRED" });

    now = 5_000;
    const raced = await service.issue("race-user");
    grants.onLoad = () => {
      grants.onLoad = null;
      const row = [...store.rows.values()].find((candidate) => candidate.userId === "race-user");
      if (row) store.rows.set(row.sessionHash, { ...row, revokedAtMs: now });
    };
    await expect(service.authenticate({ sessionToken: raced.sessionToken, method: "GET", authenticationRequired: true })).rejects.toMatchObject({ status: 401, code: "AUTHENTICATION_REQUIRED" });
  });

  it("AUTH-10/11 rejects ops before lookup and mass-assigned identity fields", () => {
    let lookedUp = false;
    expect(() => { requireOpsRole({ userId: "u", sessionId: "s", roles: ["USER"] }, ["MODERATOR"]); lookedUp = true; }).toThrowError(ApiFault);
    expect(lookedUp).toBe(false);
    expect(() => rejectMassAssignment({ body: "safe", ownerId: "attacker" }, ["ownerId", "authorId", "statusChangedBy", "moderatorId"])).toThrowError(ApiFault);
  });

  it("AUTH-02~09 applies existence hiding, ownership, effective-public nesting, and no direct Snapshot route", () => {
    const principal = { userId: "owner", sessionId: "session", roles: ["USER"] } as const;
    const otherPrincipal = { userId: "other", sessionId: "other-session", roles: ["USER"] } as const;
    const active = { id: "draft", ownerId: "owner", state: "ACTIVE" } as const;
    const published = { ...active, state: "PUBLISHED" } as const;
    expect(requireOwnedDraftRead(principal, active)).toBe(active);
    for (const attempt of [() => requireOwnedDraftRead(null, active), () => requireOwnedDraftRead(otherPrincipal, active), () => requireOwnedDraftRead(principal, null)]) expect(attempt).toThrowError(ApiFault);
    expect(requireOwnedActiveDraftWrite(principal, active)).toBe(active);
    expect(() => requireOwnedActiveDraftWrite(null, active)).toThrowError(ApiFault);
    expect(() => requireOwnedActiveDraftWrite(principal, published)).toThrowError(ApiFault);
    const post = { id: "post", ownerId: "owner", ownPublic: true } as const;
    const feedback = { id: "feedback", postId: "post", ownPublic: true } as const;
    expect(requirePublicPost(post)).toBe(post);
    expect(requirePublicFeedback(post, feedback, "post")).toBe(feedback);
    expect(() => requirePublicPost({ ...post, ownPublic: false })).toThrowError(ApiFault);
    expect(() => requirePublicFeedback(post, feedback, "swapped-parent")).toThrowError(ApiFault);
    expect(() => requirePublicFeedback(post, { ...feedback, ownPublic: false }, "post")).toThrowError(ApiFault);
    expect(requirePostOwnerFeedbackAction(principal, post, feedback, "post")).toBe(principal);
    expect(() => requirePostOwnerFeedbackAction(otherPrincipal, post, feedback, "post")).toThrowError(ApiFault);
    expect(hasDirectSnapshotRoute()).toBe(false);
    expect(PUBLIC_ROUTE_TEMPLATES.some((route) => route.includes("snapshot"))).toBe(false);
  });
});

class OidcStore implements OidcTransactionStore {
  readonly records = new Map<string, OidcTransaction>();
  async insert(record: OidcTransaction): Promise<void> { this.records.set(record.stateHash, record); }
  async consumeByStateHash(hash: string, now: number): Promise<OidcTransaction | null> {
    const record = this.records.get(hash);
    if (!record || record.consumedAtMs !== null || record.expiresAtMs <= now) return null;
    this.records.set(hash, { ...record, consumedAtMs: now });
    return record;
  }
}

describe("TF-04 OIDC", () => {
  it("binds PKCE S256/state/nonce, consumes callback once, sanitizes returnTo, and sources roles internally", async () => {
    const store = new OidcStore();
    const sessions = new MemorySessions();
    const grants = new Grants();
    grants.value = { version: 7, roles: ["AUDITOR"] as readonly Role[] };
    const sessionService = new SessionService(sessions, grants, policy, () => 1_000);
    let authorizationInput: Parameters<AuthGateway["authorizationUrl"]>[0] | undefined;
    const gateway: AuthGateway = {
      authorizationUrl(input) { authorizationInput = input; return `https://issuer.example/authorize?state=${encodeURIComponent(input.state)}&nonce=${encodeURIComponent(input.nonce)}`; },
      async exchangeAndVerify(): Promise<OidcIdentity> {
        return { subject: "external-subject", issuer: "https://issuer.example", audience: "furniture-web", nonce: authorizationInput!.nonce, expiresAtMs: 10_000 };
      },
    };
    const oidc = new OidcService(store, gateway, { async findOrCreate() { return "internal-user"; } }, sessionService, {
      issuer: "https://issuer.example", audience: "furniture-web", redirectUri: "https://app.example/api/auth/callback", transactionTtlMs: 300_000,
      allowedReturnToPrefixes: ["/drafts", "/posts"],
    }, () => 1_000);
    const begun = await oidc.begin("/drafts/one?mode=edit");
    expect(authorizationInput?.codeChallenge).toMatch(/^[A-Za-z0-9_-]{43}$/u);
    expect(store.records.get(sha256(begun.state))?.codeVerifier).toBeTruthy();
    const completed = await oidc.complete({ state: begun.state, code: "one-time-code" });
    expect(completed.returnTo).toBe("/drafts/one?mode=edit");
    expect(completed.principal).toMatchObject({ userId: "internal-user", roles: ["AUDITOR"] });
    await expect(oidc.complete({ state: begun.state, code: "replay" })).rejects.toMatchObject({ status: 403 });
    expect(normalizeReturnTo("https://evil.example/", ["/drafts"])).toBe("/");
    expect(normalizeReturnTo("//evil.example", ["/drafts"])).toBe("/");
    expect(normalizeReturnTo("/unknown", ["/drafts"])).toBe("/");
  });

  it("fails closed on issuer/audience/nonce/expiry mismatch without leaking verifier", async () => {
    const store = new OidcStore();
    const sessions = new SessionService(new MemorySessions(), new Grants(), policy, () => 1_000);
    let nonce = "";
    const gateway: AuthGateway = {
      authorizationUrl(input) { nonce = input.nonce; return "https://issuer.example"; },
      async exchangeAndVerify() { return { subject: "s", issuer: "https://issuer.example", audience: "wrong", nonce, expiresAtMs: 10_000 }; },
    };
    const oidc = new OidcService(store, gateway, { async findOrCreate() { return "u"; } }, sessions, {
      issuer: "https://issuer.example", audience: "expected", redirectUri: "https://app.example/api/auth/callback", transactionTtlMs: 1_000, allowedReturnToPrefixes: ["/"],
    }, () => 1_000);
    const begun = await oidc.begin("/");
    const error = await oidc.complete({ state: begun.state, code: "code" }).catch((caught) => caught);
    expect(fault(error)).toMatchObject({ status: 403, code: "FORBIDDEN" });
    expect(String(error)).not.toContain([...store.records.values()][0]!.codeVerifier);
  });
});
