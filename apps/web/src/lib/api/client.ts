import { decode, ErrorEnvelopeSchema } from "@furniture-arrangement/contracts/browser";

import { csrfUnavailableFailure, httpFailure, malformedFailure, networkFailure } from "./errors.js";
import type {
  ApiErrorEnvelope,
  ApiFailure,
  ApiObservation,
  ApiObserver,
  ApiResult,
  JsonValue,
  RequestSpec,
} from "./types.js";

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
export type CsrfTokenProvider = () => string | null;

export interface BrowserApiClientOptions {
  readonly fetch?: FetchLike;
  readonly csrfToken?: CsrfTokenProvider;
  readonly observe?: ApiObserver;
  readonly basePath?: string;
}

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function safeRequestId(value: string | null): string | undefined {
  return value && value.length <= 200 ? value : undefined;
}

function responseRequestId(payload: unknown, headerValue: string | null): string | undefined {
  const headerRequestId = safeRequestId(headerValue);
  if (headerRequestId) return headerRequestId;
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const meta = record.meta;
    if (meta && typeof meta === "object") {
      const value = (meta as Record<string, unknown>).requestId;
      if (typeof value === "string" && value.length <= 200) return value;
    }
    const error = record.error;
    if (error && typeof error === "object") {
      const value = (error as Record<string, unknown>).requestId;
      if (typeof value === "string" && value.length <= 200) return value;
    }
  }
  return undefined;
}

function assertApiPath(path: string, basePath: string): void {
  if (!path.startsWith("/") || path.startsWith("//") || /[\u0000-\u001F\\]/.test(path)) {
    throw new TypeError("API path must be a same-origin absolute path.");
  }
  const parsed = new URL(path, "https://api.invalid");
  if (parsed.origin !== "https://api.invalid" || (parsed.pathname !== basePath && !parsed.pathname.startsWith(`${basePath}/`))) {
    throw new TypeError(`API path must stay under ${basePath}.`);
  }
}

function emit(observer: ApiObserver | undefined, event: ApiObservation): void {
  try {
    observer?.(Object.freeze(event));
  } catch {
    // Observability must never change the user-facing request result.
  }
}

function malformedErrorEnvelope(status: number, requestId?: string): ApiFailure {
  return {
    ...malformedFailure({ ok: false, code: "MALFORMED_RESPONSE", paths: ["/error"] }, requestId),
    status,
  };
}

export class BrowserApiClient {
  readonly #fetch: FetchLike;
  readonly #csrfToken: CsrfTokenProvider;
  readonly #observe: ApiObserver | undefined;
  readonly #basePath: string;

  constructor(options: BrowserApiClientOptions = {}) {
    this.#fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.#csrfToken = options.csrfToken ?? (() => null);
    this.#observe = options.observe;
    this.#basePath = options.basePath ?? "/api/v1";
  }

  async request<T>(spec: RequestSpec<T>): Promise<ApiResult<T>> {
    const method = spec.method ?? "GET";
    assertApiPath(spec.path, this.#basePath);
    if (spec.intent && spec.body !== undefined) throw new TypeError("Use the intent snapshot as the only idempotent request body.");
    if (spec.intent && spec.intent.operation !== spec.operation) throw new TypeError("Intent operation does not match request operation.");

    const headers = new Headers({ Accept: "application/json" });
    const unsafe = UNSAFE_METHODS.has(method);
    const requiresCsrf = spec.requiresCsrf ?? unsafe;
    if (requiresCsrf) {
      const csrf = this.#csrfToken();
      if (!csrf) {
        const failure = csrfUnavailableFailure();
        emit(this.#observe, { type: "api_failure", stage: "csrf", operation: spec.operation, method, routeTemplate: spec.routeTemplate, code: failure.code });
        return failure;
      }
      headers.set("X-CSRF-Token", csrf);
    }
    if (spec.intent) headers.set("Idempotency-Key", spec.intent.key);

    const body: JsonValue | undefined = spec.intent?.payload ?? spec.body;
    if (body !== undefined) headers.set("Content-Type", "application/json");

    let response: Response;
    try {
      const init: RequestInit = {
        method,
        headers,
        credentials: "same-origin",
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        ...(spec.signal === undefined ? {} : { signal: spec.signal }),
      };
      response = await this.#fetch(spec.path, init);
    } catch {
      const failure = networkFailure();
      emit(this.#observe, { type: "api_failure", stage: "network", operation: spec.operation, method, routeTemplate: spec.routeTemplate, code: failure.code });
      return failure;
    }

    const headerRequestId = response.headers.get("X-Request-Id");
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      const failure = malformedErrorEnvelope(response.status, safeRequestId(headerRequestId));
      emit(this.#observe, { type: "api_failure", stage: "decode", operation: spec.operation, method, routeTemplate: spec.routeTemplate, status: response.status, code: failure.code, ...(failure.requestId === undefined ? {} : { requestId: failure.requestId }) });
      return failure;
    }

    if (response.ok) {
      const result = decode<T>(spec.schema, payload);
      if (!result.ok) {
        const requestId = responseRequestId(payload, headerRequestId);
        const failure = { ...malformedFailure(result, requestId), status: response.status };
        emit(this.#observe, { type: "api_failure", stage: "decode", operation: spec.operation, method, routeTemplate: spec.routeTemplate, status: response.status, code: failure.code, ...(requestId === undefined ? {} : { requestId }) });
        return failure;
      }
      const requestId = responseRequestId(payload, headerRequestId);
      return { ok: true, status: response.status, value: result.value, ...(requestId === undefined ? {} : { requestId }) };
    }

    const decodedError = decode<ApiErrorEnvelope>(ErrorEnvelopeSchema, payload);
    if (!decodedError.ok) {
      const requestId = responseRequestId(payload, headerRequestId);
      const failure = malformedErrorEnvelope(response.status, requestId);
      emit(this.#observe, { type: "api_failure", stage: "decode", operation: spec.operation, method, routeTemplate: spec.routeTemplate, status: response.status, code: failure.code, ...(requestId === undefined ? {} : { requestId }) });
      return failure;
    }
    const failure = httpFailure(response.status, decodedError.value, response.headers.get("Retry-After"), safeRequestId(headerRequestId));
    emit(this.#observe, { type: "api_failure", stage: "http", operation: spec.operation, method, routeTemplate: spec.routeTemplate, status: response.status, code: failure.code, ...(failure.requestId === undefined ? {} : { requestId: failure.requestId }) });
    return failure;
  }
}

export function csrfTokenFromCookie(cookie: string, cookieName = "__Host-csrf"): string | null {
  const prefix = `${encodeURIComponent(cookieName)}=`;
  for (const part of cookie.split(";")) {
    const candidate = part.trim();
    if (!candidate.startsWith(prefix)) continue;
    try {
      return decodeURIComponent(candidate.slice(prefix.length)) || null;
    } catch {
      return null;
    }
  }
  return null;
}

export function cookieCsrfTokenProvider(cookieName = "__Host-csrf"): CsrfTokenProvider {
  return () => typeof document === "undefined" ? null : csrfTokenFromCookie(document.cookie, cookieName);
}
