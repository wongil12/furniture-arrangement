import { ApiFault } from "./fault.js";

export type Role = "USER" | "MODERATOR" | "AUDITOR";

export interface Principal {
  readonly userId: string;
  readonly sessionId: string;
  readonly roles: readonly Role[];
}

export function requirePrincipal(principal: Principal | null): Principal {
  if (!principal) throw new ApiFault(401, "AUTHENTICATION_REQUIRED", "로그인이 필요합니다.");
  return principal;
}

export function requireOpsRole(principal: Principal | null, allowed: readonly Role[]): Principal {
  const authenticated = requirePrincipal(principal);
  if (!authenticated.roles.some((role) => allowed.includes(role))) {
    throw new ApiFault(403, "FORBIDDEN", "이 작업을 수행할 권한이 없습니다.");
  }
  return authenticated;
}

export function rejectMassAssignment(input: Readonly<Record<string, unknown>>, forbidden: readonly string[]): void {
  const found = forbidden.filter((field) => Object.prototype.hasOwnProperty.call(input, field));
  if (found.length > 0) {
    throw new ApiFault(400, "VALIDATION_FAILED", "입력값을 확인해 주세요.", {
      safeDetails: { fields: found.slice().sort() },
    });
  }
}
