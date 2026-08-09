import type { DecodeFailure } from "@furniture-arrangement/contracts/browser";

import type { ApiErrorEnvelope, ApiFailure } from "./types.js";

const ACCESS_UNAVAILABLE = "찾을 수 없거나 접근할 수 없습니다.";

function requestIdOf(envelope: ApiErrorEnvelope | undefined, fallback?: string): string | undefined {
  const value = envelope?.error.requestId ?? fallback;
  return value && value.length <= 200 ? value : undefined;
}

export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Math.max(0, Number(value));
  const date = Date.parse(value);
  if (!Number.isFinite(date)) return undefined;
  return Math.max(0, Math.ceil((date - now) / 1_000));
}

export function malformedFailure(
  failure: DecodeFailure,
  requestId?: string,
): ApiFailure {
  const unsupported = failure.code === "UNSUPPORTED_GEOMETRY_VERSION";
  return {
    ok: false,
    kind: unsupported ? "unsupported_geometry" : "malformed_response",
    code: failure.code,
    message: unsupported
      ? "지원하지 않는 배치 형식이라 내용을 열 수 없습니다."
      : "응답을 확인할 수 없습니다. 다시 시도해 주세요.",
    action: "retry",
    preserveInput: true,
    ...(requestId === undefined ? {} : { requestId }),
  };
}

export function networkFailure(): ApiFailure {
  return {
    ok: false,
    kind: "network",
    code: "NETWORK_ERROR",
    message: "연결하지 못했습니다. 현재 입력은 유지되었습니다.",
    action: "retry",
    preserveInput: true,
  };
}

export function csrfUnavailableFailure(): ApiFailure {
  return {
    ok: false,
    kind: "csrf_invalid",
    code: "CSRF_TOKEN_UNAVAILABLE",
    message: "로그인 정보를 새로 확인한 뒤 다시 시도해 주세요.",
    action: "refresh_session",
    preserveInput: true,
  };
}

export function httpFailure(
  status: number,
  envelope: ApiErrorEnvelope,
  retryAfterHeader: string | null,
  fallbackRequestId?: string,
): ApiFailure {
  const { error } = envelope;
  const requestId = requestIdOf(envelope, fallbackRequestId);
  const shared = {
    ok: false as const,
    status,
    code: error.code,
    ...(requestId === undefined ? {} : { requestId }),
  };

  if (status === 401) {
    return { ...shared, kind: "authentication_required", message: "로그인이 필요합니다. 현재 입력은 유지되었습니다.", action: "login", preserveInput: true };
  }
  if (status === 403 && error.code === "CSRF_VALIDATION_FAILED") {
    return { ...shared, kind: "csrf_invalid", message: "로그인 정보를 새로 확인한 뒤 다시 시도해 주세요.", action: "refresh_session", preserveInput: true };
  }
  if (status === 403) {
    return { ...shared, kind: "forbidden", message: "이 작업을 수행할 수 없습니다.", action: "dismiss", preserveInput: true };
  }
  if (status === 404) {
    return { ...shared, kind: "access_unavailable", message: ACCESS_UNAVAILABLE, action: "retry", preserveInput: true };
  }
  if (status === 409) {
    if (error.code === "IDEMPOTENCY_KEY_REUSED") {
      return { ...shared, kind: "conflict", message: "같은 요청 키에 다른 내용이 사용되었습니다. 현재 입력을 확인해 주세요.", action: "edit_input", preserveInput: true };
    }
    return { ...shared, kind: "conflict", message: "다른 화면에서 변경되었습니다. 현재 입력은 유지되었습니다.", action: "reload_latest", preserveInput: true, ...(error.details === undefined ? {} : { details: error.details }) };
  }
  if (status === 422) {
    return {
      ...shared,
      kind: "validation",
      message: "입력값을 확인해 주세요.",
      action: "edit_input",
      preserveInput: true,
      ...(error.fieldErrors === undefined ? {} : { fieldErrors: error.fieldErrors }),
      ...(error.conflicts === undefined ? {} : { conflicts: error.conflicts }),
      ...(error.details === undefined ? {} : { details: error.details }),
    };
  }
  if (status === 429) {
    const retryAfterSeconds = parseRetryAfter(retryAfterHeader);
    return { ...shared, kind: "rate_limited", message: "잠시 후 다시 시도해 주세요.", action: "wait_and_retry", preserveInput: true, ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }) };
  }
  if (status === 503) {
    return { ...shared, kind: "service_unavailable", message: "일시적으로 사용할 수 없습니다. 현재 입력은 유지되었습니다.", action: "retry", preserveInput: true };
  }
  return {
    ...shared,
    kind: "request_invalid",
    message: "요청을 처리할 수 없습니다. 입력을 확인해 주세요.",
    action: "edit_input",
    preserveInput: true,
    ...(error.fieldErrors === undefined ? {} : { fieldErrors: error.fieldErrors }),
    ...(error.conflicts === undefined ? {} : { conflicts: error.conflicts }),
  };
}
