import { Type, type Static, type TSchema } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

export const SafeInteger = Type.Integer({ minimum: Number.MIN_SAFE_INTEGER, maximum: Number.MAX_SAFE_INTEGER });
export const FurnitureDimensionMm = Type.Integer({ minimum: 100, maximum: 10_000 });
export const NonNegativeRevision = Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER });
export const OpaqueId = Type.String({ minLength: 1, maxLength: 200 });
export const Rfc3339Utc = Type.String({ pattern: "^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\\.[0-9]+)?Z$" });
export const Rotation = Type.Union([Type.Literal(0), Type.Literal(90), Type.Literal(180), Type.Literal(270)]);
export const GeometryV1Schema = Type.Object({ version: Type.Literal(1), kind: Type.Literal("RECTANGLE"), widthMm: SafeInteger, depthMm: SafeInteger }, { additionalProperties: false, $id: "GeometryV1" });
export const StructureV1Schema = Type.Object({ draftStructureId: OpaqueId, kind: Type.Union([Type.Literal("DOOR"), Type.Literal("WINDOW")]), wallRef: Type.Object({ kind: Type.Literal("RECTANGLE_SIDE"), side: Type.Union([Type.Literal("TOP"), Type.Literal("RIGHT"), Type.Literal("BOTTOM"), Type.Literal("LEFT")]) }, { additionalProperties: false }), offsetMm: SafeInteger, widthMm: SafeInteger }, { additionalProperties: false, $id: "StructureV1" });
export const FurnitureV1Schema = Type.Object({ draftFurnitureId: OpaqueId, name: Type.String({ maxLength: 100 }), note: Type.Union([Type.Null(), Type.String({ maxLength: 500 })]), widthMm: FurnitureDimensionMm, depthMm: FurnitureDimensionMm, placement: Type.Object({ xMm: SafeInteger, yMm: SafeInteger, rotation: Rotation }, { additionalProperties: false }) }, { additionalProperties: false, $id: "FurnitureV1" });
export const DraftDocumentV1Schema = Type.Object({ snapshotSchemaVersion: Type.Literal(1), geometry: Type.Union([Type.Null(), GeometryV1Schema]), structures: Type.Array(StructureV1Schema, { maxItems: 8 }), furniture: Type.Array(FurnitureV1Schema, { maxItems: 20 }), publication: Type.Object({ title: Type.String({ maxLength: 120 }), description: Type.String({ maxLength: 5000 }) }, { additionalProperties: false }) }, { additionalProperties: false, $id: "DraftDocumentV1" });
export const ValidationSummarySchema = Type.Object({ publishable: Type.Boolean(), issues: Type.Array(Type.Object({ path: Type.String(), code: Type.String(), severity: Type.Literal("ERROR") }, { additionalProperties: false })), conflicts: Type.Array(Type.Object({ code: Type.Union([Type.Literal("OUT_OF_BOUNDS"), Type.Literal("FURNITURE_OVERLAP"), Type.Literal("STRUCTURE_OVERLAP")]), sourceId: OpaqueId, targetId: OpaqueId }, { additionalProperties: false })) }, { additionalProperties: false, $id: "ValidationSummary" });
export const FeedbackViewSchema = Type.Object({ id: OpaqueId, kind: Type.Union([Type.Literal("COMMENT"), Type.Literal("PROPOSAL")]), receptionStatus: Type.Union([Type.Literal("OPEN"), Type.Literal("ACKNOWLEDGED"), Type.Literal("PLANNED"), Type.Literal("DECLINED")]), statusRevision: NonNegativeRevision, statusChangedAt: Rfc3339Utc, statusChangedByRole: Type.Union([Type.Null(), Type.Literal("POST_AUTHOR")]), createdAt: Rfc3339Utc }, { additionalProperties: false, $id: "FeedbackView" });
export const ErrorEnvelopeSchema = Type.Object({ error: Type.Object({ code: Type.String(), message: Type.String(), fieldErrors: Type.Optional(Type.Array(Type.Object({ path: Type.String(), code: Type.String(), message: Type.String() }, { additionalProperties: false }))), conflicts: Type.Optional(Type.Array(Type.Object({ code: Type.String(), sourceId: OpaqueId, targetId: OpaqueId }, { additionalProperties: false }))), details: Type.Optional(Type.Record(Type.String(), Type.Unknown())), requestId: OpaqueId }, { additionalProperties: false }) }, { additionalProperties: false, $id: "ErrorEnvelope" });
export const DraftResponseSchema = Type.Object({ data: Type.Object({ id: OpaqueId, state: Type.Union([Type.Literal("ACTIVE"), Type.Literal("PUBLISHED")]), revision: NonNegativeRevision, document: Type.Optional(DraftDocumentV1Schema), validation: Type.Optional(ValidationSummarySchema), createdAt: Type.Optional(Rfc3339Utc), updatedAt: Type.Optional(Rfc3339Utc) }, { additionalProperties: false }), meta: Type.Object({ requestId: OpaqueId }, { additionalProperties: false }) }, { additionalProperties: false, $id: "DraftResponse" });

export type DraftDocumentV1 = Static<typeof DraftDocumentV1Schema>;
export type FeedbackView = Static<typeof FeedbackViewSchema>;

export interface DecodeFailure { readonly ok: false; readonly code: "MALFORMED_RESPONSE" | "UNSUPPORTED_GEOMETRY_VERSION"; readonly paths: readonly string[] }
export interface DecodeSuccess<T> { readonly ok: true; readonly value: T }

function containsUnsupportedGeometryVersion(input: unknown): boolean {
  if (Array.isArray(input)) return input.some(containsUnsupportedGeometryVersion);
  if (!input || typeof input !== "object") return false;
  const record = input as Record<string, unknown>;
  if ("snapshotSchemaVersion" in record && record.snapshotSchemaVersion !== 1) return true;
  const geometry = record.geometry;
  if (geometry && typeof geometry === "object") {
    const versioned = geometry as Record<string, unknown>;
    if (versioned.version !== 1 || versioned.kind !== "RECTANGLE") return true;
  }
  return Object.values(record).some(containsUnsupportedGeometryVersion);
}

export function decode<T>(schema: TSchema, input: unknown): DecodeSuccess<T> | DecodeFailure {
  if (Value.Check(schema, input)) return { ok: true, value: input as T };
  const paths = [...Value.Errors(schema, input)].map((error) => error.path || "/").sort();
  const unsupported = containsUnsupportedGeometryVersion(input);
  return { ok: false, code: unsupported ? "UNSUPPORTED_GEOMETRY_VERSION" : "MALFORMED_RESPONSE", paths };
}
