import { ApiFault, dependencyUnavailable, type Principal } from "../ops/index.js";
import { randomOpaqueToken, sha256, sha256Base64Url } from "./crypto.js";
import type { SessionCredentials, SessionService } from "./session.js";

const PRINTABLE_STATE = /^[\x21-\x7e]{16,256}$/u;

export interface OidcTransaction {
  readonly id: string;
  readonly stateHash: string;
  readonly nonceHash: string;
  readonly codeVerifier: string;
  readonly issuer: string;
  readonly redirectUri: string;
  readonly returnTo: string;
  readonly expiresAtMs: number;
  readonly consumedAtMs: number | null;
}

export interface OidcTransactionStore {
  insert(record: OidcTransaction): Promise<void>;
  consumeByStateHash(stateHash: string, nowMs: number): Promise<OidcTransaction | null>;
}

export interface OidcIdentity {
  readonly subject: string;
  readonly issuer: string;
  readonly audience: string;
  readonly nonce: string;
  readonly expiresAtMs: number;
}

export interface AuthGateway {
  authorizationUrl(input: {
    readonly state: string;
    readonly nonce: string;
    readonly redirectUri: string;
    readonly codeChallenge: string;
  }): string;
  exchangeAndVerify(input: { readonly code: string; readonly codeVerifier: string; readonly redirectUri: string }): Promise<OidcIdentity>;
}

export interface PrincipalLinker {
  findOrCreate(issuer: string, subject: string): Promise<string>;
}

export interface BeginOidcResult {
  readonly authorizationUrl: string;
  readonly state: string;
}

export interface CompleteOidcResult {
  readonly returnTo: string;
  readonly credentials: SessionCredentials;
  readonly principal: Principal;
}

export interface OidcPolicy {
  readonly issuer: string;
  readonly audience: string;
  readonly redirectUri: string;
  readonly transactionTtlMs: number;
  readonly allowedReturnToPrefixes: readonly string[];
}

export function normalizeReturnTo(value: string | undefined, allowedPrefixes: readonly string[]): string {
  if (!value) return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f\u007f]/u.test(value)) return "/";
  let parsed: URL;
  try {
    parsed = new URL(value, "https://same-origin.invalid");
  } catch {
    return "/";
  }
  if (parsed.origin !== "https://same-origin.invalid") return "/";
  const relative = `${parsed.pathname}${parsed.search}${parsed.hash}`;
  return allowedPrefixes.some((prefix) => relative === prefix || relative.startsWith(`${prefix}/`) || relative.startsWith(`${prefix}?`)) ? relative : "/";
}

export class OidcService {
  readonly #store: OidcTransactionStore;
  readonly #gateway: AuthGateway;
  readonly #linker: PrincipalLinker;
  readonly #sessions: SessionService;
  readonly #policy: OidcPolicy;
  readonly #clock: () => number;

  constructor(store: OidcTransactionStore, gateway: AuthGateway, linker: PrincipalLinker, sessions: SessionService, policy: OidcPolicy, clock: () => number = Date.now) {
    this.#store = store;
    this.#gateway = gateway;
    this.#linker = linker;
    this.#sessions = sessions;
    this.#policy = policy;
    this.#clock = clock;
  }

  async begin(returnTo?: string): Promise<BeginOidcResult> {
    const state = randomOpaqueToken();
    const nonce = randomOpaqueToken();
    const codeVerifier = randomOpaqueToken(48);
    const now = this.#clock();
    const record: OidcTransaction = {
      id: randomOpaqueToken(18),
      stateHash: sha256(state),
      nonceHash: sha256(nonce),
      codeVerifier,
      issuer: this.#policy.issuer,
      redirectUri: this.#policy.redirectUri,
      returnTo: normalizeReturnTo(returnTo, this.#policy.allowedReturnToPrefixes),
      expiresAtMs: now + this.#policy.transactionTtlMs,
      consumedAtMs: null,
    };
    try {
      await this.#store.insert(record);
    } catch {
      throw dependencyUnavailable("AUTH_DEPENDENCY_UNAVAILABLE");
    }
    return {
      state,
      authorizationUrl: this.#gateway.authorizationUrl({
        state,
        nonce,
        redirectUri: record.redirectUri,
        codeChallenge: sha256Base64Url(codeVerifier),
      }),
    };
  }

  async complete(input: { readonly state: string; readonly code: string }): Promise<CompleteOidcResult> {
    if (!PRINTABLE_STATE.test(input.state) || input.code.length < 1) throw new ApiFault(403, "FORBIDDEN", "로그인 요청을 확인할 수 없습니다.");
    const now = this.#clock();
    let transaction: OidcTransaction | null;
    try {
      transaction = await this.#store.consumeByStateHash(sha256(input.state), now);
    } catch {
      throw dependencyUnavailable("AUTH_DEPENDENCY_UNAVAILABLE");
    }
    if (!transaction || transaction.consumedAtMs !== null || now >= transaction.expiresAtMs || transaction.issuer !== this.#policy.issuer || transaction.redirectUri !== this.#policy.redirectUri) {
      throw new ApiFault(403, "FORBIDDEN", "로그인 요청을 확인할 수 없습니다.");
    }
    let identity: OidcIdentity;
    try {
      identity = await this.#gateway.exchangeAndVerify({ code: input.code, codeVerifier: transaction.codeVerifier, redirectUri: transaction.redirectUri });
    } catch {
      throw dependencyUnavailable("AUTH_DEPENDENCY_UNAVAILABLE");
    }
    if (identity.issuer !== this.#policy.issuer || identity.audience !== this.#policy.audience || identity.expiresAtMs <= now || sha256(identity.nonce) !== transaction.nonceHash) {
      throw new ApiFault(403, "FORBIDDEN", "로그인 요청을 확인할 수 없습니다.");
    }
    try {
      const userId = await this.#linker.findOrCreate(identity.issuer, identity.subject);
      const credentials = await this.#sessions.issue(userId);
      return { returnTo: transaction.returnTo, credentials, principal: credentials.principal };
    } catch (error) {
      if (error instanceof ApiFault) throw error;
      throw dependencyUnavailable("AUTH_DEPENDENCY_UNAVAILABLE");
    }
  }
}
