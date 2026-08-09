import type { IdempotencyIntent, JsonValue } from "./types.js";

export type IdempotencyKeyFactory = () => string;

const DANGEROUS_JSON_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "__defineGetter__",
  "__defineSetter__",
  "__lookupGetter__",
  "__lookupSetter__",
]);

const isPlainObject = (value: object): boolean => {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

function ownDataValue(value: object, key: PropertyKey): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor || !("value" in descriptor)) {
    throw new TypeError("JSON payload properties must be own data properties.");
  }
  return descriptor.value;
}

function assertSafeKey(key: string): void {
  if (DANGEROUS_JSON_KEYS.has(key)) {
    throw new TypeError("JSON payload contains a prohibited property name.");
  }
}

function snapshotArray(value: readonly unknown[], seen: Set<object>): readonly JsonValue[] {
  if (Object.getPrototypeOf(value) !== Array.prototype) {
    throw new TypeError("JSON payload arrays must use the standard array prototype.");
  }
  const lengthValue = ownDataValue(value, "length");
  if (!Number.isSafeInteger(lengthValue) || (lengthValue as number) < 0) {
    throw new TypeError("JSON payload arrays must have a safe length.");
  }
  const length = lengthValue as number;
  const ownKeys = Reflect.ownKeys(value);
  if (ownKeys.length !== length + 1 || !ownKeys.includes("length")) {
    throw new TypeError("JSON payload arrays must contain only dense indexed values.");
  }

  const output: JsonValue[] = [];
  for (let index = 0; index < length; index += 1) {
    const key = String(index);
    if (!Object.hasOwn(value, key)) {
      throw new TypeError("JSON payload arrays must not contain holes.");
    }
    output.push(snapshotJson(ownDataValue(value, key), seen));
  }
  return Object.freeze(output);
}

function snapshotObject(value: object, seen: Set<object>): { readonly [key: string]: JsonValue } {
  if (!isPlainObject(value)) throw new TypeError("JSON payload objects must be plain objects.");
  const output = Object.create(null) as Record<string, JsonValue>;
  for (const key of Reflect.ownKeys(value).sort((left, right) => String(left).localeCompare(String(right)))) {
    if (typeof key !== "string") throw new TypeError("JSON payload must not contain symbol properties.");
    assertSafeKey(key);
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw new TypeError("JSON payload properties must be enumerable own data properties.");
    }
    Object.defineProperty(output, key, {
      value: snapshotJson(descriptor.value, seen),
      enumerable: true,
      configurable: false,
      writable: false,
    });
  }
  return Object.freeze(output);
}

function snapshotJson(value: unknown, seen: Set<object>): JsonValue {
  if (value === null || typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new TypeError("Idempotency payload numbers must be safe integers.");
    return value;
  }
  if (typeof value !== "object") throw new TypeError("Idempotency payload must be JSON data.");
  if (seen.has(value)) throw new TypeError("Idempotency payload must not contain cycles.");
  seen.add(value);
  try {
    if (Array.isArray(value)) return snapshotArray(value, seen);
    return snapshotObject(value, seen);
  } finally {
    seen.delete(value);
  }
}

export function immutableJsonSnapshot<T extends JsonValue>(value: T): T {
  return snapshotJson(value, new Set()) as T;
}

export function defaultIdempotencyKeyFactory(): string {
  const key = globalThis.crypto?.randomUUID?.();
  if (!key) throw new Error("Secure browser randomUUID is unavailable.");
  return key;
}

function assertKey(key: string): void {
  if (key.length < 8 || key.length > 128 || !/^[\x20-\x7E]+$/.test(key)) {
    throw new TypeError("Idempotency-Key must be 8-128 printable ASCII characters.");
  }
}

export class IdempotencyIntentManager {
  readonly #keyFactory: IdempotencyKeyFactory;

  constructor(keyFactory: IdempotencyKeyFactory = defaultIdempotencyKeyFactory) {
    this.#keyFactory = keyFactory;
  }

  create<T extends JsonValue>(operation: string, payload: T): IdempotencyIntent<T> {
    if (!operation) throw new TypeError("Operation is required.");
    const key = this.#keyFactory();
    assertKey(key);
    return Object.freeze({ key, operation, payload: immutableJsonSnapshot(payload) });
  }

  retry<T extends JsonValue>(intent: IdempotencyIntent<T>): IdempotencyIntent<T> {
    assertKey(intent.key);
    return intent;
  }
}
