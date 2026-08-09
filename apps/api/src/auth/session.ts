import { ApiFault, dependencyUnavailable, type Principal, type Role } from "../ops/index.js";
import { constantTimeHashEqual, randomOpaqueToken, sha256 } from "./crypto.js";

export interface SessionRecord {
  readonly id: string;
  readonly sessionHash: string;
  readonly csrfHash: string;
  readonly userId: string;
  readonly grantVersion: number;
  readonly issuedAtMs: number;
  readonly idleExpiresAtMs: number;
  readonly absoluteExpiresAtMs: number;
  readonly revokedAtMs: number | null;
  readonly rotatedAtMs: number | null;
}

export interface NewSessionRecord extends SessionRecord {}

export interface SessionStore {
  insert(record: NewSessionRecord): Promise<void>;
  findBySessionHash(sessionHash: string): Promise<SessionRecord | null>;
  confirmActive(id: string, grantVersion: number, nowMs: number, idleExpiresAtMs: number): Promise<boolean>;
  consumeForRotation(sessionHash: string, nowMs: number): Promise<SessionRecord | null>;
  revoke(id: string, revokedAtMs: number, rotated: boolean): Promise<void>;
  revokeForUser(userId: string, revokedAtMs: number): Promise<void>;
}

export interface InternalGrant {
  readonly version: number;
  readonly roles: readonly Role[];
}

export interface InternalGrantSource {
  load(userId: string): Promise<InternalGrant>;
}

export interface SessionPolicy {
  readonly idleTtlMs: number;
  readonly absoluteTtlMs: number;
  readonly touchIntervalMs: number;
  readonly expectedOrigin: string;
}

export interface SessionCredentials {
  readonly sessionToken: string;
  readonly csrfToken: string;
  readonly principal: Principal;
  readonly sessionCookie: string;
  readonly csrfCookie: string;
}

export interface AuthenticateRequest {
  readonly sessionToken?: string;
  readonly csrfToken?: string;
  readonly method: string;
  readonly origin?: string;
  readonly contentType?: string;
  readonly authenticationRequired: boolean;
}

export type Clock = () => number;

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function authenticationRequired(): ApiFault {
  return new ApiFault(401, "AUTHENTICATION_REQUIRED", "로그인이 필요합니다.");
}

function csrfFailed(): ApiFault {
  return new ApiFault(403, "CSRF_VALIDATION_FAILED", "요청을 확인할 수 없습니다.");
}

export function sessionCookie(token: string): string {
  return `__Host-session=${token}; Path=/; Secure; HttpOnly; SameSite=Lax`;
}

export function csrfCookie(token: string): string {
  return `__Host-csrf=${token}; Path=/; Secure; SameSite=Lax`;
}

export function clearSessionCookies(): readonly [string, string] {
  return [
    "__Host-session=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0",
    "__Host-csrf=; Path=/; Secure; SameSite=Lax; Max-Age=0",
  ];
}

export class SessionService {
  readonly #store: SessionStore;
  readonly #grants: InternalGrantSource;
  readonly #policy: SessionPolicy;
  readonly #clock: Clock;
  readonly #id: () => string;

  constructor(store: SessionStore, grants: InternalGrantSource, policy: SessionPolicy, clock: Clock = Date.now, id: () => string = randomOpaqueToken) {
    if (policy.idleTtlMs <= 0 || policy.absoluteTtlMs < policy.idleTtlMs || policy.touchIntervalMs < 0) {
      throw new TypeError("Invalid session TTL policy");
    }
    this.#store = store;
    this.#grants = grants;
    this.#policy = policy;
    this.#clock = clock;
    this.#id = id;
  }

  async issue(userId: string): Promise<SessionCredentials> {
    const now = this.#clock();
    try {
      const grant = await this.#grants.load(userId);
      const sessionToken = randomOpaqueToken();
      const csrfToken = randomOpaqueToken();
      const id = this.#id();
      await this.#store.insert({
        id,
        sessionHash: sha256(sessionToken),
        csrfHash: sha256(csrfToken),
        userId,
        grantVersion: grant.version,
        issuedAtMs: now,
        idleExpiresAtMs: now + this.#policy.idleTtlMs,
        absoluteExpiresAtMs: now + this.#policy.absoluteTtlMs,
        revokedAtMs: null,
        rotatedAtMs: null,
      });
      return {
        sessionToken,
        csrfToken,
        principal: { userId, sessionId: id, roles: Object.freeze([...grant.roles]) },
        sessionCookie: sessionCookie(sessionToken),
        csrfCookie: csrfCookie(csrfToken),
      };
    } catch (error) {
      if (error instanceof ApiFault) throw error;
      throw dependencyUnavailable("AUTH_DEPENDENCY_UNAVAILABLE");
    }
  }

  async authenticate(request: AuthenticateRequest): Promise<Principal | null> {
    // Anonymous public GET must remain available during session-store outages.
    if (!request.sessionToken && !request.authenticationRequired) return null;
    if (!request.sessionToken) throw authenticationRequired();
    const now = this.#clock();
    let record: SessionRecord | null;
    try {
      record = await this.#store.findBySessionHash(sha256(request.sessionToken));
    } catch {
      throw dependencyUnavailable("AUTH_DEPENDENCY_UNAVAILABLE");
    }
    if (!record || record.revokedAtMs !== null || record.rotatedAtMs !== null || now >= record.idleExpiresAtMs || now >= record.absoluteExpiresAtMs) {
      throw authenticationRequired();
    }
    if (!constantTimeHashEqual(request.sessionToken, record.sessionHash)) throw authenticationRequired();

    let grant: InternalGrant;
    try {
      grant = await this.#grants.load(record.userId);
    } catch {
      throw dependencyUnavailable("AUTH_DEPENDENCY_UNAVAILABLE");
    }
    if (grant.version !== record.grantVersion) {
      try {
        await this.#store.revoke(record.id, now, true);
      } catch {
        throw dependencyUnavailable("AUTH_DEPENDENCY_UNAVAILABLE");
      }
      throw authenticationRequired();
    }

    this.#validateCsrf(request, record);
    const nextIdleExpiry = record.idleExpiresAtMs - now <= this.#policy.touchIntervalMs
      ? Math.min(now + this.#policy.idleTtlMs, record.absoluteExpiresAtMs)
      : record.idleExpiresAtMs;
    try {
      // This conditional write is the final authorization predicate. A revoke,
      // rotate, expiry, or grant-version change after the initial read wins.
      if (!await this.#store.confirmActive(record.id, grant.version, now, nextIdleExpiry)) throw authenticationRequired();
    } catch (error) {
      if (error instanceof ApiFault) throw error;
      throw dependencyUnavailable("AUTH_DEPENDENCY_UNAVAILABLE");
    }
    return { userId: record.userId, sessionId: record.id, roles: Object.freeze([...grant.roles]) };
  }

  async rotate(currentSessionToken: string): Promise<SessionCredentials> {
    const now = this.#clock();
    let record: SessionRecord | null;
    try {
      record = await this.#store.consumeForRotation(sha256(currentSessionToken), now);
    } catch {
      throw dependencyUnavailable("AUTH_DEPENDENCY_UNAVAILABLE");
    }
    if (!record) throw authenticationRequired();
    return this.issue(record.userId);
  }

  async logout(sessionToken: string): Promise<readonly [string, string]> {
    const now = this.#clock();
    try {
      const record = await this.#store.findBySessionHash(sha256(sessionToken));
      if (record && record.revokedAtMs === null) await this.#store.revoke(record.id, now, false);
      return clearSessionCookies();
    } catch {
      throw dependencyUnavailable("AUTH_DEPENDENCY_UNAVAILABLE");
    }
  }

  async revokeUser(userId: string): Promise<void> {
    try {
      await this.#store.revokeForUser(userId, this.#clock());
    } catch {
      throw dependencyUnavailable("AUTH_DEPENDENCY_UNAVAILABLE");
    }
  }

  #validateCsrf(request: AuthenticateRequest, record: SessionRecord): void {
    if (!UNSAFE_METHODS.has(request.method.toUpperCase())) return;
    if (request.origin !== this.#policy.expectedOrigin) throw csrfFailed();
    if (!request.contentType || request.contentType.split(";", 1)[0]?.trim().toLowerCase() !== "application/json") throw csrfFailed();
    if (!request.csrfToken || !constantTimeHashEqual(request.csrfToken, record.csrfHash)) throw csrfFailed();
  }
}
