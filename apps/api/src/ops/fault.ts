export type SafeErrorCode =
  | "AUTHENTICATION_REQUIRED"
  | "AUTH_DEPENDENCY_UNAVAILABLE"
  | "CSRF_VALIDATION_FAILED"
  | "FORBIDDEN"
  | "RESOURCE_NOT_FOUND"
  | "VALIDATION_FAILED"
  | "IDEMPOTENCY_KEY_INVALID"
  | "IDEMPOTENCY_KEY_REUSED"
  | "FEEDBACK_STATUS_REVISION_CONFLICT"
  | "REPORT_REVISION_CONFLICT"
  | "REPORT_ASSIGNED_TO_OTHER"
  | "REPORT_TRANSITION_INVALID"
  | "WITHDRAW_REASON_NOTE_INVALID"
  | "CHALLENGE_REQUIRED"
  | "CHALLENGE_INVALID"
  | "CHALLENGE_ALREADY_USED"
  | "RATE_LIMITED"
  | "SAFETY_DEPENDENCY_UNAVAILABLE"
  | "OPERATIONS_DEPENDENCY_UNAVAILABLE";

export class ApiFault extends Error {
  readonly status: number;
  readonly code: SafeErrorCode;
  readonly safeDetails?: Readonly<Record<string, unknown>>;
  readonly retryAfterSeconds?: number;

  constructor(
    status: number,
    code: SafeErrorCode,
    message: string,
    options: { readonly safeDetails?: Readonly<Record<string, unknown>>; readonly retryAfterSeconds?: number } = {},
  ) {
    super(message);
    this.name = "ApiFault";
    this.status = status;
    this.code = code;
    if (options.safeDetails !== undefined) this.safeDetails = options.safeDetails;
    if (options.retryAfterSeconds !== undefined) this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

export function dependencyUnavailable(code: "AUTH_DEPENDENCY_UNAVAILABLE" | "SAFETY_DEPENDENCY_UNAVAILABLE" | "OPERATIONS_DEPENDENCY_UNAVAILABLE"): ApiFault {
  return new ApiFault(503, code, "일시적으로 요청을 처리할 수 없습니다.");
}

export function notFound(): ApiFault {
  return new ApiFault(404, "RESOURCE_NOT_FOUND", "요청한 리소스를 찾을 수 없습니다.");
}

export interface ErrorEnvelope {
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details?: Readonly<Record<string, unknown>>;
    readonly requestId: string;
  };
}

export function toErrorEnvelope(error: unknown, requestId: string): { readonly status: number; readonly headers: Readonly<Record<string, string>>; readonly body: ErrorEnvelope } {
  const fault = error instanceof ApiFault ? error : dependencyUnavailable("OPERATIONS_DEPENDENCY_UNAVAILABLE");
  const headers: Record<string, string> = { "X-Request-Id": requestId, "Cache-Control": "no-store" };
  if (fault.retryAfterSeconds !== undefined) headers["Retry-After"] = String(fault.retryAfterSeconds);
  const errorBody: ErrorEnvelope["error"] = fault.safeDetails === undefined
    ? { code: fault.code, message: fault.message, requestId }
    : { code: fault.code, message: fault.message, details: fault.safeDetails, requestId };
  return { status: fault.status, headers: Object.freeze(headers), body: { error: errorBody } };
}
