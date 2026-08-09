import { ApiFault, dependencyUnavailable } from "../ops/index.js";
import { sha256 } from "../auth/index.js";

const VALID_JTI = /^[\x20-\x7e]{16,128}$/u;

export interface VerifiedChallengeClaims {
  readonly issuer: string;
  readonly audience: string;
  readonly action: string;
  readonly jti: string;
  readonly expiresAtMs: number;
}

export interface ChallengeGateway {
  verifySignature(token: string): Promise<VerifiedChallengeClaims>;
}

/** Only dependency failures may cross the gateway boundary as 503. */
export class ChallengeProviderUnavailableError extends Error {
  override readonly name = "ChallengeProviderUnavailableError";
}

/** Gateways may use this type for malformed, forged, or claim-invalid tokens. */
export class InvalidChallengeError extends Error {
  override readonly name = "InvalidChallengeError";
}

export interface ChallengePolicy {
  readonly issuers: readonly string[];
  readonly audience: string;
  readonly action: "content_report";
  readonly clockSkewMs: number;
}

export interface ChallengeScope {
  readonly scopeId: string;
  readonly issuerHash: string;
  readonly jtiHash: string;
  readonly expiresAtMs: number;
}

export class ChallengeVerifier {
  constructor(private readonly gateway: ChallengeGateway, private readonly policy: ChallengePolicy, private readonly clock: () => number = Date.now) {}

  async verifyStructure(token: string | undefined): Promise<ChallengeScope> {
    if (!token) throw new ApiFault(403, "CHALLENGE_REQUIRED", "신고 확인이 필요합니다.");
    let claims: VerifiedChallengeClaims;
    try {
      claims = await this.gateway.verifySignature(token);
    } catch (error) {
      if (error instanceof ChallengeProviderUnavailableError) throw dependencyUnavailable("SAFETY_DEPENDENCY_UNAVAILABLE");
      // Unknown verification failures are fail-closed as invalid credentials;
      // adapters must opt in explicitly to the provider-outage classification.
      throw new ApiFault(403, "CHALLENGE_INVALID", "신고 확인에 실패했습니다.");
    }
    const issuer = this.policy.issuers.find((candidate) => candidate === claims.issuer);
    if (!issuer || claims.audience !== this.policy.audience || claims.action !== this.policy.action || !VALID_JTI.test(claims.jti)) {
      throw new ApiFault(403, "CHALLENGE_INVALID", "신고 확인에 실패했습니다.");
    }
    return {
      scopeId: `anon-challenge:${sha256(`${issuer}\u0000${claims.jti}`)}`,
      issuerHash: sha256(issuer),
      jtiHash: sha256(claims.jti),
      expiresAtMs: claims.expiresAtMs,
    };
  }

  requireCurrent(scope: ChallengeScope): void {
    if (scope.expiresAtMs + this.policy.clockSkewMs <= this.clock()) throw new ApiFault(403, "CHALLENGE_INVALID", "신고 확인에 실패했습니다.");
  }
}
