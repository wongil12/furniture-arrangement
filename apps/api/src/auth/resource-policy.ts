import { ApiFault, notFound, requirePrincipal, type Principal } from "../ops/index.js";

export interface OwnedDraftResource {
  readonly id: string;
  readonly ownerId: string;
  readonly state: "ACTIVE" | "PUBLISHED";
}

export interface PublicPostResource {
  readonly id: string;
  readonly ownerId: string;
  readonly ownPublic: boolean;
}

export interface PublicFeedbackResource {
  readonly id: string;
  readonly postId: string;
  readonly ownPublic: boolean;
}

export function requireOwnedDraftRead(principal: Principal | null, draft: OwnedDraftResource | null): OwnedDraftResource {
  // Draft GET intentionally hides existence from anonymous callers too.
  if (!principal || !draft || draft.ownerId !== principal.userId) throw notFound();
  return draft;
}

export function requireOwnedActiveDraftWrite(principal: Principal | null, draft: OwnedDraftResource | null): OwnedDraftResource & { readonly state: "ACTIVE" } {
  const caller = requirePrincipal(principal);
  if (!draft || draft.ownerId !== caller.userId || draft.state !== "ACTIVE") throw notFound();
  return draft as OwnedDraftResource & { readonly state: "ACTIVE" };
}

export function requirePublicPost(post: PublicPostResource | null): PublicPostResource {
  if (!post?.ownPublic) throw notFound();
  return post;
}

export function requirePublicFeedback(post: PublicPostResource | null, feedback: PublicFeedbackResource | null, expectedPostId: string): PublicFeedbackResource {
  const parent = requirePublicPost(post);
  if (parent.id !== expectedPostId || !feedback || feedback.postId !== parent.id || !feedback.ownPublic) throw notFound();
  return feedback;
}

export function requirePostOwnerFeedbackAction(principal: Principal | null, post: PublicPostResource | null, feedback: PublicFeedbackResource | null, expectedPostId: string): Principal {
  const caller = requirePrincipal(principal);
  const parent = requirePublicPost(post);
  requirePublicFeedback(parent, feedback, expectedPostId);
  if (parent.ownerId !== caller.userId) throw new ApiFault(403, "FORBIDDEN", "이 작업을 수행할 권한이 없습니다.");
  return caller;
}

export const PUBLIC_ROUTE_TEMPLATES = Object.freeze([
  "/api/v1/posts/:postId",
  "/api/v1/posts/:postId/comments",
  "/api/v1/posts/:postId/proposals",
  "/api/v1/posts/:postId/proposals/:proposalId/comparison",
] as const);

export function hasDirectSnapshotRoute(): false {
  return false;
}
