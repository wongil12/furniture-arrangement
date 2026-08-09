export * from "./command.js";
export * from "./cursor.js";
export * from "./fault.js";
export * from "./memory-store.js";
export * from "./model.js";
export * from "./postgres.js";
export * from "./service.js";

import { Type, TypeBoxValidatorCompiler, type TypeBoxTypeProvider } from "@fastify/type-provider-typebox";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { ComparisonService } from "../comparison/service.js";
import { PostService } from "../posts/service.js";
import { ProposalService } from "../proposals/service.js";
import { DraftService, type CommandResponse } from "./service.js";
import { Tf03ApiError } from "./model.js";

const Id = Type.String({ minLength: 1, maxLength: 200 });
const IdempotencyHeaders = Type.Object({ "idempotency-key": Type.String({ minLength: 1, maxLength: 200 }) }, { additionalProperties: true });
const DraftStateQuery = Type.Object({ state: Type.Union([Type.Literal("ACTIVE"), Type.Literal("PUBLISHED")]), cursor: Type.Optional(Type.String({ minLength: 1, maxLength: 4_096 })), limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 20 })) }, { additionalProperties: false });
const PublicListQuery = Type.Object({ receptionStatus: Type.Optional(Type.Union([Type.Literal("OPEN"), Type.Literal("ACKNOWLEDGED"), Type.Literal("PLANNED"), Type.Literal("DECLINED")])), cursor: Type.Optional(Type.String({ minLength: 1, maxLength: 4_096 })), limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 20 })) }, { additionalProperties: false });
const DraftPath = Type.Object({ draftId: Id });
const PostPath = Type.Object({ postId: Id });
const ProposalPath = Type.Object({ postId: Id, proposalId: Id });
const CreateDraftBody = Type.Object({ document: Type.Optional(Type.Unknown()) }, { additionalProperties: false });
const ReplaceDraftBody = Type.Object({ expectedRevision: Type.Integer({ minimum: 0 }), document: Type.Unknown() }, { additionalProperties: false });
const PublishDraftBody = Type.Object({ expectedRevision: Type.Integer({ minimum: 0 }), publicDisclosureAcknowledged: Type.Boolean() }, { additionalProperties: false });
const CreateCommentBody = Type.Object({ body: Type.String({ maxLength: 1_000 }), publicDisclosureAcknowledged: Type.Boolean() }, { additionalProperties: false });
const ProposalPlacement = Type.Object({ snapshotFurnitureId: Id, xMm: Type.Integer(), yMm: Type.Integer(), rotation: Type.Union([Type.Literal(0), Type.Literal(90), Type.Literal(180), Type.Literal(270)]) }, { additionalProperties: false });
const CreateProposalBody = Type.Object({ baseLayoutSnapshotId: Id, description: Type.String({ maxLength: 2_000 }), placements: Type.Array(ProposalPlacement, { maxItems: 20 }), publicDisclosureAcknowledged: Type.Boolean(), unchangedProposalAcknowledged: Type.Boolean() }, { additionalProperties: false });

export interface Tf03RoutePrincipal { readonly userId: string; readonly displayName: string }
export interface Tf03RouteDependencies {
  readonly drafts: DraftService;
  readonly posts: PostService;
  readonly proposals: ProposalService;
  readonly comparisons: ComparisonService;
  /** TASK-012 owns session/CSRF verification; TF-03 receives only its result. */
  readonly requirePrincipal: (request: FastifyRequest) => Promise<Tf03RoutePrincipal> | Tf03RoutePrincipal;
}

type PublicFault = { readonly status: number; readonly code: string; readonly message: string; readonly details?: Readonly<Record<string, unknown>>; readonly retryAfterSeconds?: number };

function requestId(request: FastifyRequest): string { return request.id; }

function idempotencyKey(request: FastifyRequest): string {
  const value = request.headers["idempotency-key"];
  if (typeof value !== "string" || value.trim().length === 0) throw new Tf03ApiError(400, "VALIDATION_FAILED", "Idempotency-Key를 확인해 주세요.");
  return value;
}

function publicFault(error: unknown): PublicFault {
  if (error instanceof Tf03ApiError) return {
    status: error.status,
    code: error.code,
    message: error.message,
    ...(error.details === undefined ? {} : { details: error.details }),
  };
  if (error && typeof error === "object") {
    const value = error as Partial<PublicFault>;
    if (typeof value.status === "number" && Number.isInteger(value.status) && value.status >= 400 && value.status <= 599 && typeof value.code === "string" && typeof value.message === "string") return value as PublicFault;
    if ((error as { readonly statusCode?: unknown }).statusCode === 400) return { status: 400, code: "VALIDATION_FAILED", message: "입력값을 확인해 주세요." };
  }
  return { status: 503, code: "DEPENDENCY_UNAVAILABLE", message: "일시적으로 요청을 처리할 수 없습니다." };
}

function commandReply<T>(reply: { code(statusCode: number): { send(payload: unknown): unknown } }, request: FastifyRequest, result: CommandResponse<T>): unknown {
  return reply.code(result.status).send({ data: result.value, meta: { requestId: requestId(request), replay: result.replay } });
}

/**
 * Registers the complete TF-03 HTTP boundary. The caller supplies the approved
 * TASK-012 principal adapter, keeping authentication middleware out of this task.
 */
export function registerTf03Routes(app: FastifyInstance, dependencies: Tf03RouteDependencies): void {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.setValidatorCompiler(TypeBoxValidatorCompiler);
  api.setErrorHandler((error, request, reply) => {
    const fault = publicFault(error);
    if (fault.retryAfterSeconds !== undefined) reply.header("Retry-After", String(fault.retryAfterSeconds));
    reply.header("X-Request-Id", requestId(request)).header("Cache-Control", "no-store").code(fault.status).send({ error: { code: fault.code, message: fault.message, ...(fault.details === undefined ? {} : { details: fault.details }), requestId: requestId(request) } });
  });

  api.post("/api/v1/drafts", { schema: { headers: IdempotencyHeaders, body: CreateDraftBody } }, async (request, reply) => {
    const principal = await dependencies.requirePrincipal(request);
    return commandReply(reply, request, await dependencies.drafts.create(principal.userId, request.body.document ?? null, idempotencyKey(request)));
  });
  api.get("/api/v1/drafts", { schema: { querystring: DraftStateQuery } }, async (request) => {
    const principal = await dependencies.requirePrincipal(request);
    return { data: await dependencies.drafts.list(principal.userId, request.query.state, request.query.cursor ?? null, request.query.limit ?? 20), meta: { requestId: requestId(request) } };
  });
  api.get("/api/v1/drafts/:draftId", { schema: { params: DraftPath } }, async (request) => {
    const principal = await dependencies.requirePrincipal(request);
    return { data: await dependencies.drafts.get(principal.userId, request.params.draftId), meta: { requestId: requestId(request) } };
  });
  api.put("/api/v1/drafts/:draftId", { schema: { params: DraftPath, headers: IdempotencyHeaders, body: ReplaceDraftBody } }, async (request, reply) => {
    const principal = await dependencies.requirePrincipal(request);
    return commandReply(reply, request, await dependencies.drafts.replace(principal.userId, request.params.draftId, request.body.expectedRevision, request.body.document, idempotencyKey(request)));
  });
  api.post("/api/v1/drafts/:draftId/publish", { schema: { params: DraftPath, headers: IdempotencyHeaders, body: PublishDraftBody } }, async (request, reply) => {
    const principal = await dependencies.requirePrincipal(request);
    return commandReply(reply, request, await dependencies.drafts.publish(principal.userId, request.params.draftId, request.body.expectedRevision, request.body.publicDisclosureAcknowledged, idempotencyKey(request), requestId(request)));
  });

  api.get("/api/v1/posts/:postId", { schema: { params: PostPath } }, async (request) => ({ data: dependencies.posts.get(request.params.postId), meta: { requestId: requestId(request) } }));
  api.get("/api/v1/posts/:postId/comments", { schema: { params: PostPath, querystring: PublicListQuery } }, async (request) => ({ data: dependencies.posts.listComments(request.params.postId, request.query.receptionStatus ?? null, request.query.cursor ?? null, request.query.limit ?? 20), meta: { requestId: requestId(request) } }));
  api.post("/api/v1/posts/:postId/comments", { schema: { params: PostPath, headers: IdempotencyHeaders, body: CreateCommentBody } }, async (request, reply) => {
    const principal = await dependencies.requirePrincipal(request);
    return commandReply(reply, request, await dependencies.posts.createComment(principal.userId, principal.displayName, request.params.postId, request.body, idempotencyKey(request)));
  });
  api.get("/api/v1/posts/:postId/proposals", { schema: { params: PostPath, querystring: PublicListQuery } }, async (request) => ({ data: dependencies.proposals.list(request.params.postId, request.query.receptionStatus ?? null, request.query.cursor ?? null, request.query.limit ?? 20), meta: { requestId: requestId(request) } }));
  api.post("/api/v1/posts/:postId/proposals", { schema: { params: PostPath, headers: IdempotencyHeaders, body: CreateProposalBody } }, async (request, reply) => {
    const principal = await dependencies.requirePrincipal(request);
    return commandReply(reply, request, await dependencies.proposals.create(principal.userId, principal.displayName, request.params.postId, request.body, idempotencyKey(request)));
  });
  api.get("/api/v1/posts/:postId/proposals/:proposalId", { schema: { params: ProposalPath } }, async (request) => ({ data: dependencies.proposals.get(request.params.postId, request.params.proposalId), meta: { requestId: requestId(request) } }));
  api.get("/api/v1/posts/:postId/proposals/:proposalId/comparison", { schema: { params: ProposalPath } }, async (request) => ({ data: dependencies.comparisons.get(request.params.postId, request.params.proposalId), meta: { requestId: requestId(request) } }));
}
