import { ApiFault } from "../ops/index.js";
import { sha256 } from "../auth/index.js";

export const IDEMPOTENCY_MIN_TTL_MS = 86_400_000;
const VALID_KEY = /^[\x20-\x7e]{8,128}$/u;
const FORBIDDEN_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export type CanonicalInput = null | boolean | string | number | readonly CanonicalInput[] | { readonly [key: string]: CanonicalInput };

export interface IdempotencyRecord<Result> {
  readonly scopeId: string;
  readonly operation: string;
  readonly key: string;
  readonly requestHash: string;
  readonly result: Result;
  readonly resultStatus: number;
  readonly resultCode: string;
  readonly resourceId: string | null;
  readonly eventId: string | null;
  readonly createdAtMs: number;
  readonly expiresAtMs: number;
}

export interface IdempotencyCommand<Result> {
  readonly scopeId: string;
  readonly operation: string;
  readonly key: string;
  readonly requestHash: string;
  readonly execute: () => Promise<Omit<IdempotencyRecord<Result>, "scopeId" | "operation" | "key" | "requestHash" | "createdAtMs" | "expiresAtMs">>;
}

export interface IdempotencyExecutor {
  run<Result>(command: IdempotencyCommand<Result>): Promise<{ readonly replay: boolean; readonly record: IdempotencyRecord<Result> }>;
}

export interface AtomicIdempotencyPersistence {
  loadIdempotency<Result>(scopeId: string, operation: string, key: string): Promise<IdempotencyRecord<Result> | null>;
  insertIdempotency<Result>(record: IdempotencyRecord<Result>): Promise<void>;
}

export interface AtomicTransactionRunner<Store extends AtomicIdempotencyPersistence> {
  transaction<Result>(command: (store: Store) => Promise<Result>): Promise<Result>;
}

/** Domain/event/audit and the idempotency result share the runner's UoW. */
export class TransactionalIdempotencyExecutor<Store extends AtomicIdempotencyPersistence> implements IdempotencyExecutor {
  constructor(private readonly transactions: AtomicTransactionRunner<Store>, private readonly clock: () => number = Date.now) {}

  async run<Result>(command: IdempotencyCommand<Result>): Promise<{ readonly replay: boolean; readonly record: IdempotencyRecord<Result> }> {
    validateIdempotencyKey(command.key);
    return this.transactions.transaction(async (store) => {
      const existing = await store.loadIdempotency<Result>(command.scopeId, command.operation, command.key);
      if (existing) {
        if (existing.requestHash !== command.requestHash) throw new ApiFault(409, "IDEMPOTENCY_KEY_REUSED", "이미 다른 요청에 사용된 Idempotency-Key입니다.");
        return { replay: true, record: existing };
      }
      const result = await command.execute();
      const now = this.clock();
      const record: IdempotencyRecord<Result> = Object.freeze({
        scopeId: command.scopeId, operation: command.operation, key: command.key, requestHash: command.requestHash,
        ...result, createdAtMs: now, expiresAtMs: now + IDEMPOTENCY_MIN_TTL_MS,
      });
      await store.insertIdempotency(record);
      return { replay: false, record };
    });
  }
}

export function validateIdempotencyKey(key: string | undefined): string {
  if (!key || !VALID_KEY.test(key)) throw new ApiFault(400, "IDEMPOTENCY_KEY_INVALID", "Idempotency-Key를 확인해 주세요.");
  return key;
}

export function canonicalJson(value: CanonicalInput): string {
  if (value === null || typeof value === "boolean" || typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new TypeError("Canonical input accepts safe integers only");
    return String(value);
  }
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype) throw new TypeError("Canonical array has an invalid prototype");
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.some((key) => typeof key === "symbol")) throw new TypeError("Canonical array contains a symbol");
    const expectedKeys = new Set(["length", ...Array.from({ length: value.length }, (_, index) => String(index))]);
    if (ownKeys.some((key) => typeof key !== "string" || !expectedKeys.has(key)) || ownKeys.length !== expectedKeys.size) throw new TypeError("Canonical array must be dense and contain no extra properties");
    const entries: string[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) throw new TypeError("Canonical array contains an accessor");
      entries.push(canonicalJson(descriptor.value as CanonicalInput));
    }
    return `[${entries.join(",")}]`;
  }
  const object = value as { readonly [key: string]: CanonicalInput };
  const prototype = Object.getPrototypeOf(object);
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError("Canonical input must be a plain record");
  const keys = Reflect.ownKeys(object);
  if (keys.some((key) => typeof key === "symbol")) throw new TypeError("Canonical input contains a symbol");
  const stringKeys = (keys as string[]).sort((left, right) => left < right ? -1 : left > right ? 1 : 0);
  const entries: string[] = [];
  for (const key of stringKeys) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) throw new TypeError("Canonical input contains a forbidden key");
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) throw new TypeError("Canonical input contains an accessor or hidden property");
    entries.push(`${JSON.stringify(key)}:${canonicalJson(descriptor.value as CanonicalInput)}`);
  }
  return `{${entries.join(",")}}`;
}

export function requestHash(value: CanonicalInput): string {
  return sha256(canonicalJson(value));
}

/** Test/local adapter. Production commands must use a PostgreSQL transaction implementation. */
export class MemoryIdempotencyExecutor implements IdempotencyExecutor {
  readonly #records = new Map<string, IdempotencyRecord<unknown>>();
  readonly #running = new Map<string, Promise<{ readonly replay: boolean; readonly record: IdempotencyRecord<unknown> }>>();
  readonly #clock: () => number;

  constructor(clock: () => number = Date.now) {
    this.#clock = clock;
  }

  async run<Result>(command: IdempotencyCommand<Result>): Promise<{ readonly replay: boolean; readonly record: IdempotencyRecord<Result> }> {
    validateIdempotencyKey(command.key);
    const storageKey = `${command.scopeId}\u0000${command.operation}\u0000${command.key}`;
    const existing = this.#records.get(storageKey) as IdempotencyRecord<Result> | undefined;
    if (existing) {
      if (existing.requestHash !== command.requestHash) throw new ApiFault(409, "IDEMPOTENCY_KEY_REUSED", "이미 다른 요청에 사용된 Idempotency-Key입니다.");
      return { replay: true, record: existing };
    }
    const inFlight = this.#running.get(storageKey);
    if (inFlight) {
      const settled = await inFlight as { readonly replay: boolean; readonly record: IdempotencyRecord<Result> };
      if (settled.record.requestHash !== command.requestHash) throw new ApiFault(409, "IDEMPOTENCY_KEY_REUSED", "이미 다른 요청에 사용된 Idempotency-Key입니다.");
      return { replay: true, record: settled.record };
    }
    const pending = this.#execute(command, storageKey);
    this.#running.set(storageKey, pending as Promise<{ readonly replay: boolean; readonly record: IdempotencyRecord<unknown> }>);
    try {
      return await pending;
    } finally {
      this.#running.delete(storageKey);
    }
  }

  cleanupTechnicalRecords(): number {
    const now = this.#clock();
    let removed = 0;
    for (const [key, record] of this.#records) {
      if (record.expiresAtMs <= now) {
        this.#records.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  snapshot(): readonly IdempotencyRecord<unknown>[] {
    return Object.freeze([...this.#records.values()]);
  }

  async #execute<Result>(command: IdempotencyCommand<Result>, storageKey: string): Promise<{ readonly replay: boolean; readonly record: IdempotencyRecord<Result> }> {
    const result = await command.execute();
    const now = this.#clock();
    const record: IdempotencyRecord<Result> = Object.freeze({
      scopeId: command.scopeId,
      operation: command.operation,
      key: command.key,
      requestHash: command.requestHash,
      result: result.result,
      resultStatus: result.resultStatus,
      resultCode: result.resultCode,
      resourceId: result.resourceId,
      eventId: result.eventId,
      createdAtMs: now,
      expiresAtMs: now + IDEMPOTENCY_MIN_TTL_MS,
    });
    this.#records.set(storageKey, record as IdempotencyRecord<unknown>);
    return { replay: false, record };
  }
}
