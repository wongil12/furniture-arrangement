import { createHash } from "node:crypto";
import { Tf03ApiError, commandStorageKey, type StoredCommandResult, type Tf03MutableState, type Tf03Store } from "./model.js";

const VALID_KEY = /^[\x20-\x7e]{8,128}$/u;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

type Canonical = null | boolean | string | number | readonly Canonical[] | { readonly [key: string]: Canonical };

/**
 * Serializes a command key at the store boundary while quota is reserved outside
 * the content transaction.  This lets an exact retry observe its stored result
 * before consulting the quota dependency and closes the preflight/reserve race
 * for concurrent requests handled by the same store.
 */
const commandTails = new WeakMap<Tf03Store, Map<string, Promise<void>>>();

export interface IdempotentCommandResponse<Result> {
  readonly replay: boolean;
  readonly status: number;
  readonly value: Result;
}

export async function replayBeforeQuota<Result>(
  store: Tf03Store,
  scopeId: string,
  operation: string,
  key: string,
  hash: string,
  reserve: () => Promise<void>,
  create: (state: Tf03MutableState) => IdempotentCommandResponse<Result> | Promise<IdempotentCommandResponse<Result>>,
): Promise<IdempotentCommandResponse<Result>> {
  validateIdempotencyKey(key);
  const storageKey = commandStorageKey(scopeId, operation, key);
  let tails = commandTails.get(store);
  if (!tails) {
    tails = new Map();
    commandTails.set(store, tails);
  }
  const prior = tails.get(storageKey) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => { release = resolve; });
  tails.set(storageKey, current);
  await prior;
  try {
    const replay = replayOrConflict<Result>(store.state, scopeId, operation, key, hash);
    if (replay) return replay;
    await reserve();
    return store.transaction((state) => {
      // Recheck after quota reservation so an independently completed command
      // remains a replay rather than creating a second resource.
      const concurrentReplay = replayOrConflict<Result>(state, scopeId, operation, key, hash);
      return concurrentReplay ?? create(state);
    });
  } finally {
    release();
    if (tails.get(storageKey) === current) tails.delete(storageKey);
  }
}

function canonicalJson(value: Canonical): string {
  if (value === null || typeof value === "boolean" || typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new Tf03ApiError(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
    return String(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const object = value as Readonly<Record<string, Canonical>>;
  const prototype = Object.getPrototypeOf(object);
  if (prototype !== Object.prototype && prototype !== null) throw new Tf03ApiError(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
  const entries = Object.entries(object).sort(([left], [right]) => left.localeCompare(right));
  if (entries.some(([key]) => FORBIDDEN_KEYS.has(key))) throw new Tf03ApiError(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.");
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(",")}}`;
}

export function requestHash(input: Canonical): string {
  return createHash("sha256").update(canonicalJson(input)).digest("hex");
}

export function validateIdempotencyKey(key: string): void {
  if (!VALID_KEY.test(key)) throw new Tf03ApiError(400, "IDEMPOTENCY_KEY_INVALID", "Idempotency-Key를 확인해 주세요.");
}

export function replayOrConflict<Result>(state: Tf03MutableState, scopeId: string, operation: string, key: string, hash: string): { readonly replay: true; readonly status: number; readonly value: Result } | null {
  validateIdempotencyKey(key);
  const record = state.idempotency.get(commandStorageKey(scopeId, operation, key));
  if (!record) return null;
  if (record.requestHash !== hash) throw new Tf03ApiError(409, "IDEMPOTENCY_KEY_REUSED", "이미 다른 요청에 사용된 Idempotency-Key입니다.");
  return { replay: true, status: record.status, value: structuredClone(record.value) as Result };
}

export function storeCommandResult<Result>(state: Tf03MutableState, record: Omit<StoredCommandResult, "value"> & { readonly value: Result }): void {
  state.idempotency.set(commandStorageKey(record.scopeId, record.operation, record.key), Object.freeze({ ...record, value: structuredClone(record.value) }));
}
