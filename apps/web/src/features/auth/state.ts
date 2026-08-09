import { immutableJsonSnapshot } from "../../lib/api/idempotency.js";
import type { JsonValue } from "../../lib/api/types.js";
import { safeReturnTo } from "./return-to.js";

export const RECOVERABLE_AUTH_ACTIONS = [
  "CREATE_COMMENT",
  "START_PROPOSAL",
  "SAVE_DRAFT",
  "PUBLISH_DRAFT",
  "SUBMIT_PROPOSAL",
  "UPDATE_FEEDBACK_STATUS",
  "WITHDRAW_CONTENT",
  "REPORT_CONTENT",
] as const;

export type AuthIntendedAction = (typeof RECOVERABLE_AUTH_ACTIONS)[number];

export interface AuthRecoveryContext {
  readonly returnTo: string;
  readonly intendedAction?: AuthIntendedAction;
  readonly input?: JsonValue;
}

export type AuthState =
  | { readonly status: "checking" }
  | { readonly status: "anonymous" }
  | { readonly status: "authenticated" }
  | { readonly status: "recovery_ready"; readonly recovery: AuthRecoveryContext }
  | { readonly status: "session_expired"; readonly recovery: AuthRecoveryContext }
  | { readonly status: "login_pending"; readonly recovery: AuthRecoveryContext }
  | { readonly status: "recovery_failed"; readonly recovery: AuthRecoveryContext; readonly message: string };

export type AuthAction =
  | { readonly type: "ANONYMOUS" }
  | { readonly type: "AUTHENTICATED"; readonly recovery?: AuthRecoveryContext }
  | { readonly type: "RECOVERY_CONSUMED" }
  | { readonly type: "SESSION_EXPIRED"; readonly recovery: AuthRecoveryContext }
  | { readonly type: "LOGIN_STARTED" }
  | { readonly type: "LOGIN_FAILED"; readonly message: string }
  | { readonly type: "RESET" };

export const initialAuthState: AuthState = Object.freeze({ status: "checking" });

function snapshotRecovery(recovery: AuthRecoveryContext): AuthRecoveryContext {
  return Object.freeze({
    returnTo: recovery.returnTo,
    ...(recovery.intendedAction === undefined ? {} : { intendedAction: recovery.intendedAction }),
    ...(recovery.input === undefined ? {} : { input: immutableJsonSnapshot(recovery.input) }),
  });
}

export function createRecoveryContext(
  returnTo: string,
  origin: string,
  intendedAction?: AuthIntendedAction,
  input?: JsonValue,
): AuthRecoveryContext {
  const safe = safeReturnTo(returnTo, origin) ?? "/layouts";
  return Object.freeze({
    returnTo: safe,
    ...(intendedAction === undefined ? {} : { intendedAction }),
    ...(input === undefined ? {} : { input: immutableJsonSnapshot(input) }),
  });
}

export function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case "ANONYMOUS": return Object.freeze({ status: "anonymous" });
    case "AUTHENTICATED": return action.recovery === undefined
      ? Object.freeze({ status: "authenticated" })
      : Object.freeze({ status: "recovery_ready", recovery: snapshotRecovery(action.recovery) });
    case "RECOVERY_CONSUMED": return state.status === "recovery_ready"
      ? Object.freeze({ status: "authenticated" })
      : state;
    case "SESSION_EXPIRED": return Object.freeze({ status: "session_expired", recovery: snapshotRecovery(action.recovery) });
    case "LOGIN_STARTED": {
      if (state.status !== "session_expired" && state.status !== "recovery_failed") return state;
      return Object.freeze({ status: "login_pending", recovery: state.recovery });
    }
    case "LOGIN_FAILED": {
      if (state.status !== "login_pending") return state;
      return Object.freeze({ status: "recovery_failed", recovery: state.recovery, message: action.message });
    }
    case "RESET": return initialAuthState;
  }
}
