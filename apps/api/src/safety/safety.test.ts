import { describe, expect, it } from "vitest";
import { sha256 } from "../auth/index.js";
import type { Principal } from "../ops/index.js";
import { ChallengeProviderUnavailableError, ChallengeVerifier, type VerifiedChallengeClaims } from "./challenge.js";
import { ReportOperationsService, ReportService, TakedownService, WithdrawalService } from "./commands.js";
import { IDEMPOTENCY_MIN_TTL_MS, MemoryIdempotencyExecutor, requestHash, validateIdempotencyKey } from "./idempotency.js";
import { MemorySafetyStore } from "./memory-store.js";
import { AnonymousIpMarker, TrustedProxyResolver, canonicalIpBytes } from "./proxy.js";
import { FeedbackCreationQuotaAdapter, MemoryRateLimitStore, QuotaService } from "./quota.js";
import type { AuditEvent, CachePurger, ContentPointer, ContentTarget, ReportRecord } from "./store.js";

const user: Principal = { userId: "author", sessionId: "session-author", roles: ["USER"] };
const other: Principal = { userId: "other", sessionId: "session-other", roles: ["USER"] };
const moderator: Principal = { userId: "moderator", sessionId: "session-mod", roles: ["MODERATOR"] };
const moderatorTwo: Principal = { userId: "moderator-2", sessionId: "session-mod-2", roles: ["MODERATOR"] };
const auditor: Principal = { userId: "auditor", sessionId: "session-auditor", roles: ["AUDITOR"] };
const postPointer: ContentPointer = { type: "POST", id: "post-1", postId: "post-1" };
const commentPointer: ContentPointer = { type: "COMMENT", id: "comment-1", postId: "post-1" };
const initialContent: readonly ContentTarget[] = [
  { ...postPointer, authorId: "author", parentPublic: true, ownPublic: true },
  { ...commentPointer, authorId: "comment-author", parentPublic: true, ownPublic: true },
];

const noOpPurger: CachePurger = { async purge() {} };
let sequence = 0;
const deterministicId = () => `generated-${++sequence}`;

describe("TF-04 idempotency", () => {
  it("IDEM-01 validates 8..128 printable ASCII", () => {
    for (const value of [undefined, "short", "contains\nnewline", "x".repeat(129)]) {
      try { validateIdempotencyKey(value); throw new Error("expected failure"); } catch (error) { expect(error).toMatchObject({ status: 400, code: "IDEMPOTENCY_KEY_INVALID" }); }
    }
    expect(validateIdempotencyKey("12345678")).toBe("12345678");
  });

  it("IDEM-02~06 scopes replay by principal+operation+key and never repeats side effects", async () => {
    const executor = new MemoryIdempotencyExecutor(() => 1_000);
    let sideEffects = 0;
    const run = (scopeId: string, operation: string, hash: string) => executor.run({
      scopeId, operation, key: "idem-key-001", requestHash: hash,
      execute: async () => ({ result: { value: ++sideEffects }, resultStatus: 201, resultCode: "CREATED", resourceId: "resource", eventId: "event" }),
    });
    const first = await run("user:a", "CREATE", "a".repeat(64));
    const replay = await run("user:a", "CREATE", "a".repeat(64));
    expect(replay).toEqual({ replay: true, record: first.record });
    await expect(run("user:a", "CREATE", "b".repeat(64))).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_KEY_REUSED" });
    await run("user:a", "OTHER", "b".repeat(64));
    await run("user:b", "CREATE", "b".repeat(64));
    expect(sideEffects).toBe(3);
  });

  it("IDEM-07/08 expires only after 24h and does not persist rolled-back commands", async () => {
    let now = 0;
    const executor = new MemoryIdempotencyExecutor(() => now);
    await expect(executor.run({ scopeId: "user:a", operation: "FAIL", key: "idem-key-fail", requestHash: "a".repeat(64), execute: async () => { throw new Error("rollback"); } })).rejects.toThrow("rollback");
    expect(executor.snapshot()).toHaveLength(0);
    await executor.run({ scopeId: "user:a", operation: "OK", key: "idem-key-pass", requestHash: "b".repeat(64), execute: async () => ({ result: true, resultStatus: 200, resultCode: "OK", resourceId: null, eventId: null }) });
    expect(executor.snapshot()[0]?.expiresAtMs).toBe(IDEMPOTENCY_MIN_TTL_MS);
    now = IDEMPOTENCY_MIN_TTL_MS - 1;
    expect(executor.cleanupTechnicalRecords()).toBe(0);
    now += 1;
    expect(executor.cleanupTechnicalRecords()).toBe(1);
  });

  it("IDEM-09 concurrent same-key requests execute once and IDEM-10 stores no body/token", async () => {
    const executor = new MemoryIdempotencyExecutor();
    let effects = 0;
    const execute = () => executor.run({
      scopeId: "user:a", operation: "CONCURRENT", key: "idem-concurrent", requestHash: requestHash({ safe: "normalized" }),
      execute: async () => { effects += 1; await Promise.resolve(); return { result: { id: "one" }, resultStatus: 201, resultCode: "CREATED", resourceId: "one", eventId: null }; },
    });
    const results = await Promise.all(Array.from({ length: 20 }, execute));
    expect(effects).toBe(1);
    expect(results.filter((result) => !result.replay)).toHaveLength(1);
    expect(JSON.stringify(executor.snapshot())).not.toMatch(/challengeToken|raw body|session-cookie/u);
  });

  it("IDEM request hashing rejects accessors, dangerous keys, symbols, sparse/extra arrays, and nonstandard prototypes", () => {
    let getterReads = 0;
    const accessor = Object.defineProperty({}, "secret", { enumerable: true, get() { getterReads += 1; return "leak"; } });
    expect(() => requestHash(accessor as never)).toThrow("accessor");
    expect(getterReads).toBe(0);
    const dangerous = JSON.parse('{"__proto__":{"polluted":true}}') as never;
    expect(() => requestHash(dangerous)).toThrow("forbidden key");
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
    expect(() => requestHash({ [Symbol("secret")]: "value" } as never)).toThrow("symbol");
    const sparse = Array(2) as unknown as never;
    expect(() => requestHash(sparse)).toThrow("dense");
    const extra = [1] as number[] & { extra?: number };
    extra.extra = 2;
    expect(() => requestHash(extra as never)).toThrow("extra");
    expect(() => requestHash(Object.create({ inherited: true }) as never)).toThrow("plain record");
  });
});

describe("TF-04 trusted proxy and anonymous markers", () => {
  it("PROXY-01~05 ignores spoofing from untrusted peers, walks trusted hops right-to-left, and canonicalizes mapped IPv4", () => {
    const resolver = new TrustedProxyResolver({ cidrs: ["10.0.0.0/8", "2001:db8::/32"], forwardedHeader: "x-forwarded-for" });
    expect([...resolver.resolve("198.51.100.9", "203.0.113.7")]).toEqual([...canonicalIpBytes("198.51.100.9")]);
    expect([...resolver.resolve("10.0.0.2", "203.0.113.7, 10.0.0.1")]).toEqual([...canonicalIpBytes("203.0.113.7")]);
    expect([...canonicalIpBytes("::ffff:192.0.2.128")]).toEqual([...canonicalIpBytes("192.0.2.128")]);
    for (const malformed of ["192.0.2.1:443", "fe80::1%en0", "999.1.1.1"]) expect(() => canonicalIpBytes(malformed)).toThrow();
    try { resolver.resolve("10.0.0.2", "bad-ip"); throw new Error("expected failure"); } catch (error) { expect(error).toMatchObject({ status: 503, code: "SAFETY_DEPENDENCY_UNAVAILABLE" }); }
  });

  it("PROXY-06~11 derives purpose/day-separated current+previous markers with <=24h TTL and no raw IP", () => {
    const marker = new AnonymousIpMarker(Uint8Array.from({ length: 32 }, (_, index) => index + 1));
    const ip = canonicalIpBytes("192.0.2.9");
    const now = Date.parse("2026-08-10T23:59:59Z");
    const first = marker.markers(ip, now);
    const same = marker.markers(ip, now);
    const nextDay = marker.markers(ip, now + 2_000);
    expect(first).toEqual(same);
    expect(nextDay.previous).toBe(first.current);
    expect(nextDay.current).not.toBe(first.current);
    expect(first.expiresAtMs - now).toBe(86_400_000);
    expect(JSON.stringify(first)).not.toContain("192.0.2.9");
    expect(() => new AnonymousIpMarker(new Uint8Array(8))).toThrow();
  });

  it("PROXY-12 missing/contradictory topology fails closed", () => {
    expect(() => new TrustedProxyResolver({ cidrs: [], forwardedHeader: "x-forwarded-for" })).toThrow("Trusted proxy topology is missing");
    expect(() => new TrustedProxyResolver({ cidrs: ["10.0.0.0/99"], forwardedHeader: "x-forwarded-for" })).toThrow("Invalid trusted proxy CIDR");
  });
});

function challengeHarness(now: () => number, claims: () => VerifiedChallengeClaims): ChallengeVerifier {
  return new ChallengeVerifier({ async verifySignature() { return claims(); } }, {
    issuers: ["https://challenge.example", "https://second.example"], audience: "furniture-api", action: "content_report", clockSkewMs: 0,
  }, now);
}

describe("TF-04 safety commands", () => {
  it("SAFE-12/16 enforces Comment 11th and Proposal 6th and isolates rate-store outage through the TASK-011 port", async () => {
    const rateStore = new MemoryRateLimitStore();
    const quota = new FeedbackCreationQuotaAdapter(new QuotaService(rateStore, () => 1_000));
    for (let index = 0; index < 10; index += 1) await quota.reserve("COMMENT", "writer");
    await expect(quota.reserve("COMMENT", "writer")).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED", retryAfterSeconds: 3600 });
    for (let index = 0; index < 5; index += 1) await quota.reserve("PROPOSAL", "proposer");
    await expect(quota.reserve("PROPOSAL", "proposer")).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED" });
    rateStore.available = false;
    await expect(quota.reserve("COMMENT", "other-writer")).rejects.toMatchObject({ status: 503, code: "SAFETY_DEPENDENCY_UNAVAILABLE" });
    await expect(quota.reserve("PROPOSAL", "other-proposer")).rejects.toMatchObject({ status: 503, code: "SAFETY_DEPENDENCY_UNAVAILABLE" });
  });

  it("SAFE-13/PROXY-16 rejects anonymous report 4th across current/previous UTC marker buckets", async () => {
    const store = new MemoryRateLimitStore();
    let now = Date.parse("2026-08-09T23:59:58Z");
    const quota = new QuotaService(store, () => now);
    for (let index = 0; index < 3; index += 1) await quota.reserve("CREATE_ANON_REPORT", ["marker-day-09", "marker-day-08"]);
    now = Date.parse("2026-08-10T00:00:01Z");
    await expect(quota.reserve("CREATE_ANON_REPORT", ["marker-day-10", "marker-day-09"])).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED" });
  });

  it("PROXY-14 maps invalid signatures to 403, only typed provider outages to 503, before quota", async () => {
    const policy = { issuers: ["https://challenge.example"], audience: "furniture-api", action: "content_report" as const, clockSkewMs: 0 };
    const invalid = new ChallengeVerifier({ async verifySignature() { throw new Error("invalid signature"); } }, policy);
    let reservations = 0;
    const service = new ReportService(new MemorySafetyStore(initialContent), new MemoryIdempotencyExecutor(), new QuotaService({ async reserve() { reservations += 1; return { allowed: true, retryAfterMs: 0 }; } }), invalid,
      new TrustedProxyResolver({ cidrs: ["10.0.0.0/8"], forwardedHeader: "x-forwarded-for" }), new AnonymousIpMarker(new Uint8Array(32).fill(2)));
    await expect(service.create({ principal: null, target: postPointer, reasonCode: "SPAM", challengeToken: "bad-token", peerAddress: "10.0.0.2", xForwardedFor: "192.0.2.1", idempotencyKey: "invalid-challenge", requestId: "req-invalid" })).rejects.toMatchObject({ status: 403, code: "CHALLENGE_INVALID" });
    expect(reservations).toBe(0);
    const unavailable = new ChallengeVerifier({ async verifySignature() { throw new ChallengeProviderUnavailableError("jwks unavailable"); } }, policy);
    await expect(unavailable.verifyStructure("opaque-token")).rejects.toMatchObject({ status: 503, code: "SAFETY_DEPENDENCY_UNAVAILABLE" });
  });
  it("SAFE-01~06/21~25 withdraws only by author, normalizes OTHER note, replays, and preserves independent takedown", async () => {
    sequence = 0;
    const store = new MemorySafetyStore(initialContent, () => 2_000, deterministicId);
    const idem = new MemoryIdempotencyExecutor(() => 2_000);
    const withdrawals = new WithdrawalService(store, idem, noOpPurger);
    const result = await withdrawals.withdraw({ principal: user, target: postPointer, reasonCode: "OTHER", note: "  private detail  ", idempotencyKey: "withdraw-key-001", requestId: "req-w" });
    expect(result.value.result).toBe("WITHDRAWN");
    expect([...store.withdrawals.values()][0]).toMatchObject({ reasonNote: "private detail" });
    expect([...store.audits.values()][0]).toMatchObject({ action: "CONTENT_WITHDRAWN_BY_AUTHOR", reasonNote: "private detail" });
    expect(await withdrawals.withdraw({ principal: user, target: postPointer, reasonCode: "OTHER", note: "private detail", idempotencyKey: "withdraw-key-001", requestId: "req-w" })).toMatchObject({ replay: true });
    expect((await withdrawals.withdraw({ principal: user, target: postPointer, reasonCode: "PRIVACY", idempotencyKey: "withdraw-key-002", requestId: "req-w2" })).value.result).toBe("ALREADY_WITHDRAWN");
    const publicStore = new MemorySafetyStore(initialContent);
    await expect(new WithdrawalService(publicStore, new MemoryIdempotencyExecutor(), noOpPurger).withdraw({ principal: other, target: commentPointer, reasonCode: "PRIVACY", idempotencyKey: "withdraw-other-1", requestId: "req" })).rejects.toMatchObject({ status: 403 });
    const takedowns = new TakedownService(store, new MemoryIdempotencyExecutor(), noOpPurger);
    const taken = await takedowns.takedown({ principal: moderator, target: postPointer, reasonCode: "PERSONAL_INFORMATION", idempotencyKey: "takedown-key-01", requestId: "req-t" });
    expect(taken.value.result).toBe("TAKEN_DOWN");
    expect(store.withdrawals.size).toBe(1);
    expect(store.takedowns.size).toBe(1);
  });

  it("SAFE-22/23 rejects invalid note combinations without facts/audits/idempotent success", async () => {
    const store = new MemorySafetyStore(initialContent);
    const idem = new MemoryIdempotencyExecutor();
    const service = new WithdrawalService(store, idem, noOpPurger);
    for (const request of [
      { reasonCode: "OTHER" as const },
      { reasonCode: "OTHER" as const, note: "   " },
      { reasonCode: "OTHER" as const, note: "x".repeat(501) },
      { reasonCode: "OTHER" as const, note: "<b>html</b>" },
      { reasonCode: "PRIVACY" as const, note: "must be absent" },
    ]) await expect(service.withdraw({ principal: user, target: postPointer, idempotencyKey: "withdraw-invalid", requestId: "req", ...request })).rejects.toMatchObject({ status: 422, code: "WITHDRAW_REASON_NOTE_INVALID" });
    expect(store.withdrawals.size).toBe(0);
    expect(store.audits.size).toBe(0);
    expect(idem.snapshot()).toHaveLength(0);
  });

  it("SAFE-04/17 parent withdrawal immediately hides children and cache purge failure raises a separate safe audit", async () => {
    const store = new MemorySafetyStore(initialContent);
    const service = new WithdrawalService(store, new MemoryIdempotencyExecutor(), { async purge() { throw new Error("edge unavailable"); } });
    await service.withdraw({ principal: user, target: postPointer, reasonCode: "PRIVACY", idempotencyKey: "withdraw-cache-1", requestId: "req" });
    expect(await store.loadContent(commentPointer)).toMatchObject({ parentPublic: false, ownPublic: true });
    expect([...store.audits.values()].some((audit) => audit.action === "PUBLIC_CACHE_PURGE_FAILED")).toBe(true);
  });

  it("SAFE-09/11/32 audit or status-event faults roll back the full safety command", async () => {
    const store = new MemorySafetyStore(initialContent);
    store.failAuditInsert = true;
    await expect(new WithdrawalService(store, new MemoryIdempotencyExecutor(), noOpPurger).withdraw({ principal: user, target: postPointer, reasonCode: "PRIVACY", idempotencyKey: "withdraw-fault-1", requestId: "req" })).rejects.toThrow("audit insert failed");
    expect(store.withdrawals.size).toBe(0);
    const report = reportRecord();
    store.reports.set(report.id, report);
    store.failAuditInsert = false;
    store.failReportEventInsert = true;
    await expect(new ReportOperationsService(store, new MemoryIdempotencyExecutor()).updateStatus({ principal: moderator, reportId: report.id, status: "REVIEWING", expectedRevision: 0, idempotencyKey: "report-fault-001", requestId: "req" })).rejects.toThrow("report event insert failed");
    expect(store.reports.get(report.id)).toEqual(report);
    expect(store.reportEvents).toHaveLength(0);
  });

  it("IDEM-07 rolls domain fact and audit back when the final idempotency insert fails", async () => {
    const store = new MemorySafetyStore(initialContent);
    store.failIdempotencyInsert = true;
    await expect(new WithdrawalService(store, new MemoryIdempotencyExecutor(), noOpPurger).withdraw({
      principal: user, target: postPointer, reasonCode: "PRIVACY", idempotencyKey: "withdraw-idem-fault", requestId: "req-idem-fault",
    })).rejects.toThrow("idempotency insert failed");
    expect(store.withdrawals.size).toBe(0);
    expect(store.audits.size).toBe(0);
    expect(store.idempotency.size).toBe(0);
  });

  it("SAFE-08 report target withdrawal winning after quota preflight leaves no report or audit", async () => {
    const store = new MemorySafetyStore(initialContent, () => 1_000);
    const racingQuota = new QuotaService({
      async reserve() {
        await store.insertWithdrawal({ target: postPointer, actorId: user.userId, reasonCode: "PRIVACY", reasonNote: null, requestId: "race-withdraw" });
        return { allowed: true, retryAfterMs: 0 };
      },
    }, () => 1_000);
    const service = new ReportService(store, new MemoryIdempotencyExecutor(), racingQuota,
      challengeHarness(() => 1_000, () => ({ issuer: "https://challenge.example", audience: "furniture-api", action: "content_report", jti: "unused-challenge-01", expiresAtMs: 2_000 })),
      new TrustedProxyResolver({ cidrs: ["10.0.0.0/8"], forwardedHeader: "x-forwarded-for" }), new AnonymousIpMarker(new Uint8Array(32).fill(1)), () => 1_000);
    await expect(service.create({ principal: user, target: postPointer, reasonCode: "SPAM", peerAddress: "unused", idempotencyKey: "report-withdraw-race", requestId: "req-race" })).rejects.toMatchObject({ status: 404, code: "RESOURCE_NOT_FOUND" });
    expect(store.reports.size).toBe(0);
    expect(store.audits.size).toBe(0);
    expect(store.idempotency.size).toBe(0);
  });

  it("SAFE-07/12~16/18/26 and PROXY-14~21 create authenticated/anonymous reports with exact replay-first scope and fault isolation", async () => {
    let now = Date.parse("2026-08-10T12:00:00Z");
    let currentClaims: VerifiedChallengeClaims = { issuer: "https://challenge.example", audience: "furniture-api", action: "content_report", jti: "challenge-jti-0001", expiresAtMs: now + 60_000 };
    const challenges = challengeHarness(() => now, () => currentClaims);
    const rateStore = new MemoryRateLimitStore();
    const store = new MemorySafetyStore(initialContent, () => now, deterministicId);
    const service = new ReportService(
      store, new MemoryIdempotencyExecutor(() => now), new QuotaService(rateStore, () => now), challenges,
      new TrustedProxyResolver({ cidrs: ["10.0.0.0/8"], forwardedHeader: "x-forwarded-for" }),
      new AnonymousIpMarker(new Uint8Array(32).fill(7)), () => now,
    );
    const anonymousRequest = { principal: null, target: postPointer, reasonCode: "SPAM", details: "plain report", challengeToken: "serialized-token-a", peerAddress: "10.0.0.2", xForwardedFor: "192.0.2.3", idempotencyKey: "report-anon-001", requestId: "req-a" } as const;
    const first = await service.create(anonymousRequest);
    expect(first.value).toMatchObject({ status: "OPEN", revision: 0 });
    expect([...store.reports.values()][0]).toMatchObject({ reporterUserId: null, anonymousScopeId: `anon-challenge:${sha256("https://challenge.example\u0000challenge-jti-0001")}` });
    expect([...store.audits.values()][0]?.reasonNote).toBeNull();
    now += 120_000;
    currentClaims = { ...currentClaims, expiresAtMs: now - 1 };
    const replay = await service.create({ ...anonymousRequest, challengeToken: "different-serialization" });
    expect(replay).toEqual({ replay: true, value: first.value });
    await expect(service.create({ ...anonymousRequest, idempotencyKey: "report-anon-002" })).rejects.toMatchObject({ status: 403, code: "CHALLENGE_ALREADY_USED" });
    expect([...store.challengeClaims.values()][0]).toBe(Date.parse("2026-08-10T12:00:00Z") + 86_400_000);
    expect(JSON.stringify([...store.reports.values(), ...store.audits.values()])).not.toMatch(/serialized-token|challenge-jti-0001|192\.0\.2\.3/u);

    const authStore = new MemorySafetyStore(initialContent);
    const authRate = new MemoryRateLimitStore();
    const authService = new ReportService(authStore, new MemoryIdempotencyExecutor(), new QuotaService(authRate), challenges,
      new TrustedProxyResolver({ cidrs: ["10.0.0.0/8"], forwardedHeader: "x-forwarded-for" }), new AnonymousIpMarker(new Uint8Array(32).fill(8)));
    for (let index = 0; index < 5; index += 1) await authService.create({ principal: user, target: postPointer, reasonCode: "SPAM", peerAddress: "not-used", idempotencyKey: `auth-report-${index}`, requestId: `req-${index}` });
    await expect(authService.create({ principal: user, target: postPointer, reasonCode: "SPAM", peerAddress: "not-used", idempotencyKey: "auth-report-over", requestId: "req-over" })).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED", retryAfterSeconds: 3600 });
    authRate.available = false;
    await expect(authService.create({ principal: other, target: postPointer, reasonCode: "SPAM", peerAddress: "not-used", idempotencyKey: "auth-report-fault", requestId: "req" })).rejects.toMatchObject({ status: 503, code: "SAFETY_DEPENDENCY_UNAVAILABLE" });
  });

  it("PROXY-14/18/20 validates allowlisted issuer/audience/action/printable jti and separates equal jti across issuers", async () => {
    const now = 1_000;
    let claims: VerifiedChallengeClaims = { issuer: "https://challenge.example", audience: "furniture-api", action: "content_report", jti: "1234567890123456", expiresAtMs: 2_000 };
    const verifier = challengeHarness(() => now, () => claims);
    const one = await verifier.verifyStructure("opaque");
    claims = { ...claims, issuer: "https://second.example" };
    const two = await verifier.verifyStructure("opaque");
    expect(one.scopeId).not.toBe(two.scopeId);
    for (const invalid of [
      { ...claims, issuer: "https://evil.example" },
      { ...claims, audience: "wrong" },
      { ...claims, action: "login" },
      { ...claims, jti: "short" },
      { ...claims, jti: "x".repeat(129) },
      { ...claims, jti: "bad\nidentifier---" },
    ]) {
      claims = invalid;
      await expect(verifier.verifyStructure("opaque")).rejects.toMatchObject({ status: 403, code: "CHALLENGE_INVALID" });
    }
  });

  it("PROXY-13 isolates HMAC key rotation failure to anonymous report", async () => {
    const now = 1_000;
    const challenges = challengeHarness(() => now, () => ({ issuer: "https://challenge.example", audience: "furniture-api", action: "content_report", jti: "rotation-jti-0001", expiresAtMs: 10_000 }));
    const store = new MemorySafetyStore(initialContent, () => now);
    const service = new ReportService(
      store, new MemoryIdempotencyExecutor(), new QuotaService(new MemoryRateLimitStore(), () => now), challenges,
      new TrustedProxyResolver({ cidrs: ["10.0.0.0/8"], forwardedHeader: "x-forwarded-for" }),
      { markers() { throw new Error("secret manager unavailable"); } }, () => now,
    );
    await expect(service.create({ principal: null, target: postPointer, reasonCode: "SPAM", challengeToken: "opaque", peerAddress: "10.0.0.2", xForwardedFor: "192.0.2.4", idempotencyKey: "rotation-anon-1", requestId: "req" })).rejects.toMatchObject({ status: 503, code: "SAFETY_DEPENDENCY_UNAVAILABLE" });
    await expect(service.create({ principal: user, target: postPointer, reasonCode: "SPAM", peerAddress: "unused", idempotencyKey: "rotation-auth-1", requestId: "req" })).resolves.toMatchObject({ value: { status: "OPEN" } });
  });

  it("SAFE-27~31 serializes report claim/release/dismiss/action transitions and hides other moderator IDs", async () => {
    sequence = 0;
    const store = new MemorySafetyStore(initialContent, () => 2_000, deterministicId);
    const report = reportRecord();
    store.reports.set(report.id, report);
    const service = new ReportOperationsService(store, new MemoryIdempotencyExecutor());
    const claims = await Promise.allSettled([
      service.updateStatus({ principal: moderator, reportId: report.id, status: "REVIEWING", expectedRevision: 0, idempotencyKey: "report-claim-one", requestId: "req-1" }),
      service.updateStatus({ principal: moderatorTwo, reportId: report.id, status: "REVIEWING", expectedRevision: 0, idempotencyKey: "report-claim-two", requestId: "req-2" }),
    ]);
    expect(claims.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(claims.find((result) => result.status === "rejected")).toMatchObject({ reason: { status: 409, code: "REPORT_REVISION_CONFLICT" } });
    const claimed = store.reports.get(report.id)!;
    const assignee = claimed.assignedModeratorId === moderator.userId ? moderator : moderatorTwo;
    const nonAssignee = assignee === moderator ? moderatorTwo : moderator;
    await expect(service.updateStatus({ principal: nonAssignee, reportId: report.id, status: "OPEN", expectedRevision: 1, idempotencyKey: "report-release-bad", requestId: "req" })).rejects.toMatchObject({ status: 403, code: "REPORT_ASSIGNED_TO_OTHER" });
    const released = await service.updateStatus({ principal: assignee, reportId: report.id, status: "OPEN", expectedRevision: 1, idempotencyKey: "report-release-ok", requestId: "req" });
    expect(released.value.report).toMatchObject({ status: "OPEN", revision: 2, assignedToCaller: false });
    const claimedAgain = await service.updateStatus({ principal: nonAssignee, reportId: report.id, status: "REVIEWING", expectedRevision: 2, idempotencyKey: "report-claim-again", requestId: "req" });
    expect(claimedAgain.value.report.assignedToCaller).toBe(true);
    const dismissed = await service.updateStatus({ principal: nonAssignee, reportId: report.id, status: "DISMISSED", expectedRevision: 3, resolutionNote: "internal only", idempotencyKey: "report-dismissed", requestId: "req" });
    expect(dismissed.value.report.status).toBe("DISMISSED");
    expect(JSON.stringify(dismissed)).not.toContain("internal only");
    await expect(service.updateStatus({ principal: nonAssignee, reportId: report.id, status: "REVIEWING", expectedRevision: 4, idempotencyKey: "report-terminal", requestId: "req" })).rejects.toMatchObject({ status: 409, code: "REPORT_TRANSITION_INVALID" });
    await expect(service.updateStatus({ principal: auditor, reportId: report.id, status: "OPEN", expectedRevision: 4, idempotencyKey: "report-auditor", requestId: "req" })).rejects.toMatchObject({ status: 403 });
  });

  it("SAFE-30 requires an ACTIONED takedown audit for the exact report target", async () => {
    const store = new MemorySafetyStore(initialContent, () => 2_000, deterministicId);
    const report = reportRecord({ status: "REVIEWING", revision: 1, assignedModeratorId: moderator.userId });
    store.reports.set(report.id, report);
    const wrongAudit = auditRecord({ target: commentPointer });
    const exactAudit = auditRecord({ id: "audit-exact", target: postPointer });
    store.audits.set(wrongAudit.id, wrongAudit);
    store.audits.set(exactAudit.id, exactAudit);
    const service = new ReportOperationsService(store, new MemoryIdempotencyExecutor());
    await expect(service.updateStatus({ principal: moderator, reportId: report.id, status: "ACTIONED", expectedRevision: 1, linkedTakedownAuditId: wrongAudit.id, idempotencyKey: "report-action-bad", requestId: "req" })).rejects.toMatchObject({ status: 409 });
    const actioned = await service.updateStatus({ principal: moderator, reportId: report.id, status: "ACTIONED", expectedRevision: 1, linkedTakedownAuditId: exactAudit.id, idempotencyKey: "report-action-ok", requestId: "req" });
    expect(actioned.value.report).toMatchObject({ status: "ACTIONED", revision: 2, assignedToCaller: true });
  });

  it("SAFE-29/31 report status exact replay adds no event/audit and changed same-key payload conflicts", async () => {
    const store = new MemorySafetyStore(initialContent);
    const service = new ReportOperationsService(store, new MemoryIdempotencyExecutor());
    const report = reportRecord();
    store.reports.set(report.id, report);
    const command = { principal: moderator, reportId: report.id, status: "REVIEWING" as const, expectedRevision: 0, idempotencyKey: "report-replay-01", requestId: "req" };
    const first = await service.updateStatus(command);
    const auditCount = store.audits.size;
    const eventCount = store.reportEvents.length;
    expect(await service.updateStatus(command)).toEqual({ replay: true, value: first.value });
    expect(store.audits.size).toBe(auditCount);
    expect(store.reportEvents).toHaveLength(eventCount);
    await expect(service.updateStatus({ ...command, status: "OPEN" })).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_KEY_REUSED" });
  });
});

function reportRecord(overrides: Partial<ReportRecord> = {}): ReportRecord {
  return {
    id: "report-1", reporterUserId: "author", anonymousScopeId: null, target: postPointer, reasonCode: "SPAM", details: null,
    status: "OPEN", revision: 0, assignedModeratorId: null, statusChangedAtMs: 1_000, linkedTakedownAuditId: null,
    createdAtMs: 1_000, retentionPolicyVersion: null, ...overrides,
  };
}

function auditRecord(overrides: Partial<AuditEvent> = {}): AuditEvent {
  return {
    id: "audit-wrong", action: "CONTENT_TAKEN_DOWN", actorType: "MODERATOR", actorId: "moderator", target: postPointer,
    reasonCode: "SPAM", reasonNote: null, requestId: "req", idempotencyRecordId: null, occurredAtMs: 1_000,
    policyVersion: 1, retentionPolicyVersion: null, metadata: {}, ...overrides,
  };
}
