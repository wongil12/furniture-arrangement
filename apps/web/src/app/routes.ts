export type AppRouteId =
  | "access_unavailable"
  | "draft_editor"
  | "draft_new"
  | "layouts"
  | "post_detail"
  | "proposal_comparison"
  | "proposal_detail"
  | "proposal_new";

export interface AppRouteMatch {
  readonly id: AppRouteId;
  readonly requiresAuthentication: boolean;
  readonly params: Readonly<Record<string, string>>;
}

const segment = "([A-Za-z0-9_-]+)";
const ROUTES: readonly {
  readonly id: AppRouteId;
  readonly pattern: RegExp;
  readonly names: readonly string[];
  readonly requiresAuthentication: boolean;
}[] = [
  { id: "layouts", pattern: /^\/layouts\/?$/, names: [], requiresAuthentication: true },
  { id: "draft_new", pattern: /^\/drafts\/new\/?$/, names: [], requiresAuthentication: true },
  { id: "draft_editor", pattern: new RegExp(`^/drafts/${segment}/?$`), names: ["draftId"], requiresAuthentication: true },
  { id: "proposal_new", pattern: new RegExp(`^/posts/${segment}/proposals/new/?$`), names: ["postId"], requiresAuthentication: true },
  { id: "proposal_comparison", pattern: new RegExp(`^/posts/${segment}/proposals/${segment}/comparison/?$`), names: ["postId", "proposalId"], requiresAuthentication: false },
  { id: "proposal_detail", pattern: new RegExp(`^/posts/${segment}/proposals/${segment}/?$`), names: ["postId", "proposalId"], requiresAuthentication: false },
  { id: "post_detail", pattern: new RegExp(`^/posts/${segment}/?$`), names: ["postId"], requiresAuthentication: false },
];

export function matchAppRoute(pathname: string): AppRouteMatch {
  for (const route of ROUTES) {
    const matched = route.pattern.exec(pathname);
    if (!matched) continue;
    const params: Record<string, string> = {};
    route.names.forEach((name, index) => { params[name] = matched[index + 1]!; });
    return Object.freeze({ id: route.id, requiresAuthentication: route.requiresAuthentication, params: Object.freeze(params) });
  }
  return Object.freeze({ id: "access_unavailable", requiresAuthentication: false, params: Object.freeze({}) });
}

