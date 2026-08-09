import type { decode } from "@furniture-arrangement/contracts/browser";

export type JsonPrimitive = boolean | null | number | string;
export type JsonValue = JsonPrimitive | readonly JsonValue[] | { readonly [key: string]: JsonValue };

export type ApiMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type ResponseSchema<T> = Parameters<typeof decode<T>>[0];

export interface ApiObservation {
  readonly type: "api_failure";
  readonly stage: "csrf" | "decode" | "http" | "network";
  readonly operation: string;
  readonly method: ApiMethod;
  readonly routeTemplate: string;
  readonly status?: number;
  readonly code: string;
  readonly requestId?: string;
}

export type ApiObserver = (event: ApiObservation) => void;

export interface FieldError {
  readonly path: string;
  readonly code: string;
  readonly message: string;
}

export interface ApiConflict {
  readonly code: string;
  readonly sourceId: string;
  readonly targetId: string;
}

export interface ApiErrorEnvelope {
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly fieldErrors?: readonly FieldError[];
    readonly conflicts?: readonly ApiConflict[];
    readonly details?: Readonly<Record<string, unknown>>;
    readonly requestId: string;
  };
}

export type RecoveryAction =
  | "dismiss"
  | "edit_input"
  | "login"
  | "refresh_session"
  | "reload_latest"
  | "retry"
  | "wait_and_retry";

export interface ApiFailure {
  readonly ok: false;
  readonly kind:
    | "access_unavailable"
    | "authentication_required"
    | "conflict"
    | "csrf_invalid"
    | "forbidden"
    | "malformed_response"
    | "network"
    | "rate_limited"
    | "request_invalid"
    | "service_unavailable"
    | "unsupported_geometry"
    | "validation";
  readonly status?: number;
  readonly code: string;
  readonly message: string;
  readonly action: RecoveryAction;
  readonly preserveInput: boolean;
  readonly requestId?: string;
  readonly retryAfterSeconds?: number;
  readonly fieldErrors?: readonly FieldError[];
  readonly conflicts?: readonly ApiConflict[];
  readonly details?: Readonly<Record<string, unknown>>;
}

export interface ApiSuccess<T> {
  readonly ok: true;
  readonly status: number;
  readonly value: T;
  readonly requestId?: string;
}

export type ApiResult<T> = ApiFailure | ApiSuccess<T>;

export interface IdempotencyIntent<T extends JsonValue = JsonValue> {
  readonly key: string;
  readonly operation: string;
  readonly payload: T;
}

export interface RequestSpec<T> {
  readonly operation: string;
  readonly routeTemplate: string;
  readonly path: string;
  readonly method?: ApiMethod;
  readonly schema: ResponseSchema<T>;
  readonly body?: JsonValue;
  readonly intent?: IdempotencyIntent;
  readonly requiresCsrf?: boolean;
  readonly signal?: AbortSignal;
}
