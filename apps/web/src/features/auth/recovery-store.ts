import { immutableJsonSnapshot } from "../../lib/api/idempotency.js";
import type { JsonValue } from "../../lib/api/types.js";
import { safeRecoveryHandle, safeReturnTo } from "./return-to.js";
import {
  RECOVERABLE_AUTH_ACTIONS,
  createRecoveryContext,
  type AuthAction,
  type AuthIntendedAction,
  type AuthRecoveryContext,
} from "./state.js";

export const AUTH_RECOVERY_STORAGE_KEY = "furniture-arrangement:auth-recovery:v1";
export const AUTH_RECOVERY_TTL_MS = 10 * 60 * 1_000;
export const AUTH_RECOVERY_MAX_BYTES = 256 * 1_024;

const CLOCK_SKEW_MS = 30_000;
const ACTIONS = new Set<string>(RECOVERABLE_AUTH_ACTIONS);

export interface RecoveryStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type RecoveryHandleFactory = () => string;
export type RecoveryClock = () => number;

export interface AuthRecoveryStoreOptions {
  readonly storage: RecoveryStorage;
  readonly origin: string;
  readonly handle?: RecoveryHandleFactory;
  readonly now?: RecoveryClock;
}

export type PersistRecoveryResult =
  | { readonly ok: true; readonly handle: string; readonly expiresAtMs: number }
  | { readonly ok: false; readonly reason: "invalid" | "too_large" | "unavailable" };

export type ConsumeRecoveryResult =
  | { readonly status: "restored"; readonly recovery: AuthRecoveryContext }
  | { readonly status: "empty" | "expired" | "invalid" | "unavailable" };

interface StoredRecoveryV1 {
  readonly version: 1;
  readonly handle: string;
  readonly createdAtMs: number;
  readonly expiresAtMs: number;
  readonly context: AuthRecoveryContext;
}

function defaultRecoveryHandle(): string {
  const handle = globalThis.crypto?.randomUUID?.();
  if (!handle) throw new Error("Secure browser randomUUID is unavailable.");
  return handle;
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasOnlyKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

function isIntendedAction(value: unknown): value is AuthIntendedAction {
  return typeof value === "string" && ACTIONS.has(value);
}

function parseStoredRecovery(
  raw: string,
  expectedHandle: string,
  origin: string,
  now: number,
): ConsumeRecoveryResult {
  if (byteLength(raw) > AUTH_RECOVERY_MAX_BYTES) return Object.freeze({ status: "invalid" });

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return Object.freeze({ status: "invalid" });
  }
  if (!isPlainRecord(value) || !hasOnlyKeys(value, ["version", "handle", "createdAtMs", "expiresAtMs", "context"])) {
    return Object.freeze({ status: "invalid" });
  }
  if (
    value.version !== 1
    || value.handle !== expectedHandle
    || safeRecoveryHandle(expectedHandle) === null
    || !Number.isSafeInteger(value.createdAtMs)
    || !Number.isSafeInteger(value.expiresAtMs)
  ) {
    return Object.freeze({ status: "invalid" });
  }

  const createdAtMs = value.createdAtMs as number;
  const expiresAtMs = value.expiresAtMs as number;
  if (expiresAtMs <= now) return Object.freeze({ status: "expired" });
  if (createdAtMs > now + CLOCK_SKEW_MS || expiresAtMs <= createdAtMs || expiresAtMs - createdAtMs > AUTH_RECOVERY_TTL_MS) {
    return Object.freeze({ status: "invalid" });
  }

  if (!isPlainRecord(value.context)) return Object.freeze({ status: "invalid" });
  const context = value.context;
  const contextKeys = ["returnTo"];
  if (context.intendedAction !== undefined) contextKeys.push("intendedAction");
  if (context.input !== undefined) contextKeys.push("input");
  if (!hasOnlyKeys(context, contextKeys)) return Object.freeze({ status: "invalid" });
  if (typeof context.returnTo !== "string" || safeReturnTo(context.returnTo, origin) !== context.returnTo) {
    return Object.freeze({ status: "invalid" });
  }
  if (context.intendedAction !== undefined && !isIntendedAction(context.intendedAction)) {
    return Object.freeze({ status: "invalid" });
  }

  let input: JsonValue | undefined;
  try {
    input = context.input === undefined ? undefined : immutableJsonSnapshot(context.input as JsonValue);
  } catch {
    return Object.freeze({ status: "invalid" });
  }

  return Object.freeze({
    status: "restored",
    recovery: Object.freeze({
      returnTo: context.returnTo,
      ...(context.intendedAction === undefined ? {} : { intendedAction: context.intendedAction as AuthIntendedAction }),
      ...(input === undefined ? {} : { input }),
    }),
  });
}

export class AuthRecoveryStore {
  readonly #storage: RecoveryStorage;
  readonly #origin: string;
  readonly #handle: RecoveryHandleFactory;
  readonly #now: RecoveryClock;

  constructor(options: AuthRecoveryStoreOptions) {
    this.#storage = options.storage;
    this.#origin = options.origin;
    this.#handle = options.handle ?? defaultRecoveryHandle;
    this.#now = options.now ?? Date.now;
  }

  persist(recovery: AuthRecoveryContext): PersistRecoveryResult {
    let handle: string;
    let context: AuthRecoveryContext;
    try {
      handle = this.#handle();
      if (safeRecoveryHandle(handle) === null) return Object.freeze({ ok: false, reason: "invalid" });
      context = createRecoveryContext(recovery.returnTo, this.#origin, recovery.intendedAction, recovery.input);
    } catch {
      return Object.freeze({ ok: false, reason: "invalid" });
    }

    const createdAtMs = this.#now();
    if (!Number.isSafeInteger(createdAtMs)) return Object.freeze({ ok: false, reason: "invalid" });
    const expiresAtMs = createdAtMs + AUTH_RECOVERY_TTL_MS;
    if (!Number.isSafeInteger(expiresAtMs)) return Object.freeze({ ok: false, reason: "invalid" });
    const record: StoredRecoveryV1 = Object.freeze({ version: 1, handle, createdAtMs, expiresAtMs, context });
    const raw = JSON.stringify(record);
    if (byteLength(raw) > AUTH_RECOVERY_MAX_BYTES) return Object.freeze({ ok: false, reason: "too_large" });
    try {
      this.#storage.setItem(AUTH_RECOVERY_STORAGE_KEY, raw);
    } catch {
      return Object.freeze({ ok: false, reason: "unavailable" });
    }
    return Object.freeze({ ok: true, handle, expiresAtMs });
  }

  consume(handle: string): ConsumeRecoveryResult {
    let raw: string | null;
    try {
      raw = this.#storage.getItem(AUTH_RECOVERY_STORAGE_KEY);
      if (raw === null) return Object.freeze({ status: "empty" });
      this.#storage.removeItem(AUTH_RECOVERY_STORAGE_KEY);
    } catch {
      return Object.freeze({ status: "unavailable" });
    }
    try {
      return parseStoredRecovery(raw, handle, this.#origin, this.#now());
    } catch {
      return Object.freeze({ status: "invalid" });
    }
  }

  clear(): void {
    try {
      this.#storage.removeItem(AUTH_RECOVERY_STORAGE_KEY);
    } catch {
      // Storage availability is best-effort during logout/reset cleanup.
    }
  }
}

export function browserAuthRecoveryStore(origin = globalThis.location.origin): AuthRecoveryStore {
  return new AuthRecoveryStore({ storage: globalThis.sessionStorage, origin });
}

export function authenticatedActionFromRecovery(result: ConsumeRecoveryResult): AuthAction {
  return result.status === "restored"
    ? Object.freeze({ type: "AUTHENTICATED", recovery: result.recovery })
    : Object.freeze({ type: "AUTHENTICATED" });
}
