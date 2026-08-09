import { ApiFault, dependencyUnavailable } from "../ops/index.js";

export type QuotaOperation = "CREATE_COMMENT" | "CREATE_PROPOSAL" | "CREATE_AUTH_REPORT" | "CREATE_ANON_REPORT";

export interface QuotaRule {
  readonly limit: number;
  readonly windowMs: number;
  readonly markerTtlMs: number;
}

export const QUOTA_RULES: Readonly<Record<QuotaOperation, QuotaRule>> = Object.freeze({
  CREATE_COMMENT: { limit: 10, windowMs: 3_600_000, markerTtlMs: 3_600_000 },
  CREATE_PROPOSAL: { limit: 5, windowMs: 3_600_000, markerTtlMs: 3_600_000 },
  CREATE_AUTH_REPORT: { limit: 5, windowMs: 3_600_000, markerTtlMs: 3_600_000 },
  CREATE_ANON_REPORT: { limit: 3, windowMs: 86_400_000, markerTtlMs: 86_400_000 },
});

export interface QuotaReservation {
  readonly allowed: boolean;
  readonly retryAfterMs: number;
}

export interface RateLimitStore {
  reserve(operation: QuotaOperation, scopes: readonly string[], nowMs: number, rule: QuotaRule): Promise<QuotaReservation>;
}

export class QuotaService {
  constructor(private readonly store: RateLimitStore, private readonly clock: () => number = Date.now) {}

  async reserve(operation: QuotaOperation, scopes: readonly string[]): Promise<void> {
    let result: QuotaReservation;
    try {
      result = await this.store.reserve(operation, scopes, this.clock(), QUOTA_RULES[operation]);
    } catch {
      throw dependencyUnavailable("SAFETY_DEPENDENCY_UNAVAILABLE");
    }
    if (!result.allowed) {
      throw new ApiFault(429, "RATE_LIMITED", "요청이 너무 많습니다. 잠시 뒤 다시 시도해 주세요.", {
        retryAfterSeconds: Math.max(1, Math.ceil(result.retryAfterMs / 1000)),
      });
    }
  }
}

/**
 * TASK-011 command handlers consume this narrow port before opening their DB
 * transaction. TF-04 owns the policy/adapter; TF-03 remains the command owner.
 */
export interface FeedbackCreationQuota {
  reserve(kind: "COMMENT" | "PROPOSAL", authorUserId: string): Promise<void>;
}

export class FeedbackCreationQuotaAdapter implements FeedbackCreationQuota {
  constructor(private readonly quota: QuotaService) {}

  async reserve(kind: "COMMENT" | "PROPOSAL", authorUserId: string): Promise<void> {
    await this.quota.reserve(kind === "COMMENT" ? "CREATE_COMMENT" : "CREATE_PROPOSAL", [`user:${authorUserId}`]);
  }
}

/** Atomic sliding-window test adapter with multi-scope aggregation for UTC key rotation. */
export class MemoryRateLimitStore implements RateLimitStore {
  readonly #entries = new Map<string, number[]>();
  available = true;

  async reserve(operation: QuotaOperation, scopes: readonly string[], nowMs: number, rule: QuotaRule): Promise<QuotaReservation> {
    if (!this.available) throw new Error("rate store unavailable");
    const uniqueScopes = [...new Set(scopes)];
    const activeByKey = uniqueScopes.map((scope) => {
      const key = `${operation}\u0000${scope}`;
      const active = (this.#entries.get(key) ?? []).filter((at) => at > nowMs - rule.windowMs);
      return { key, active };
    });
    const aggregate = activeByKey.flatMap(({ active }) => active).sort((left, right) => left - right);
    if (aggregate.length >= rule.limit) return { allowed: false, retryAfterMs: Math.max(1, aggregate[0]! + rule.windowMs - nowMs) };
    const primary = activeByKey[0];
    if (!primary) throw new TypeError("At least one quota scope is required");
    primary.active.push(nowMs);
    this.#entries.set(primary.key, primary.active);
    for (const entry of activeByKey.slice(1)) this.#entries.set(entry.key, entry.active);
    return { allowed: true, retryAfterMs: 0 };
  }
}
