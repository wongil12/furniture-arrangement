import { DraftDocumentV1Schema, DraftResponseSchema, ErrorEnvelopeSchema, FeedbackViewSchema, GeometryV1Schema, ValidationSummarySchema } from "../browser/schemas.js";

export function generateOpenApi(): Record<string, unknown> {
  return {
    openapi: "3.1.0",
    info: { title: "Furniture Arrangement API", version: "1.0.0" },
    servers: [{ url: "/api/v1" }],
    paths: {
      "/drafts": { post: { operationId: "createDraft", requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { document: { $ref: "#/components/schemas/DraftDocumentV1" } }, additionalProperties: false } } } }, responses: { "201": { description: "Created", content: { "application/json": { schema: { $ref: "#/components/schemas/DraftResponse" } } } }, "400": { $ref: "#/components/responses/Error" } } } },
      "/drafts/{draftId}": { put: { operationId: "replaceDraft", parameters: [{ name: "draftId", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Updated", content: { "application/json": { schema: { $ref: "#/components/schemas/DraftResponse" } } } }, "409": { $ref: "#/components/responses/Error" }, "422": { $ref: "#/components/responses/Error" } } } }
    },
    components: {
      schemas: { GeometryV1: GeometryV1Schema, DraftDocumentV1: DraftDocumentV1Schema, ValidationSummary: ValidationSummarySchema, FeedbackView: FeedbackViewSchema, ErrorEnvelope: ErrorEnvelopeSchema, DraftResponse: DraftResponseSchema },
      responses: { Error: { description: "Safe error", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorEnvelope" } } } } }
    }
  };
}
