import type { ApiFailure } from "../lib/api/types.js";
import type { AppRouteMatch } from "./routes.js";

export type ShellState =
  | { readonly status: "initial_loading"; readonly route: AppRouteMatch }
  | { readonly status: "ready"; readonly route: AppRouteMatch }
  | { readonly status: "access_unavailable"; readonly route: AppRouteMatch; readonly message: string; readonly requestId?: string }
  | { readonly status: "recoverable_error"; readonly route: AppRouteMatch; readonly failure: ApiFailure };

export function initialShellState(route: AppRouteMatch): ShellState {
  return Object.freeze({ status: "initial_loading", route });
}

export function shellReady(route: AppRouteMatch): ShellState {
  return Object.freeze({ status: "ready", route });
}

export function shellFailure(route: AppRouteMatch, failure: ApiFailure): ShellState {
  if (failure.kind === "access_unavailable") {
    return Object.freeze({
      status: "access_unavailable",
      route,
      message: "찾을 수 없거나 접근할 수 없습니다.",
      ...(failure.requestId === undefined ? {} : { requestId: failure.requestId }),
    });
  }
  return Object.freeze({ status: "recoverable_error", route, failure });
}
