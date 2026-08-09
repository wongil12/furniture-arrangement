import { describe, expect, it } from "vitest";
import { DraftDocumentV1Schema, DraftResponseSchema, FeedbackViewSchema, SafeInteger, decode } from "../browser/index.js";

describe("runtime DTO decoders", () => {
  it("VER-01 accepts v1", () => {
    const document = { snapshotSchemaVersion: 1, geometry: { version: 1, kind: "RECTANGLE", widthMm: 4000, depthMm: 3000 }, structures: [], furniture: [], publication: { title: "", description: "" } };
    expect(decode(DraftDocumentV1Schema, document).ok).toBe(true);
  });
  it("VER-02/03 rejects unknown kind and version with a stable error", () => {
    const document = { snapshotSchemaVersion: 1, geometry: { version: 1, kind: "RECTANGLE", widthMm: 4000, depthMm: 3000 }, structures: [], furniture: [], publication: { title: "", description: "" } };
    expect(decode(DraftDocumentV1Schema, { ...document, geometry: { ...document.geometry, kind: "ORTHOGONAL_POLYGON" } })).toMatchObject({ ok: false, code: "UNSUPPORTED_GEOMETRY_VERSION" });
    expect(decode(DraftDocumentV1Schema, { ...document, geometry: { ...document.geometry, version: 2 } })).toMatchObject({ ok: false, code: "UNSUPPORTED_GEOMETRY_VERSION" });
  });
  it("VER-04 turns an unsupported stored response into a safe decode failure", () => {
    const response = { data: { id: "d", state: "ACTIVE", revision: 1, document: { snapshotSchemaVersion: 2, geometry: { version: 2, kind: "POLYGON", widthMm: 4000, depthMm: 3000 }, structures: [], furniture: [], publication: { title: "", description: "" } } }, meta: { requestId: "r" } };
    expect(() => decode(DraftResponseSchema, response)).not.toThrow();
    expect(decode(DraftResponseSchema, response)).toMatchObject({ ok: false, code: "UNSUPPORTED_GEOMETRY_VERSION" });
  });
  it("rejects unsafe integers and malformed UTC DTO", () => {
    expect(decode<number>(SafeInteger, Number.MAX_SAFE_INTEGER + 1).ok).toBe(false);
    expect(decode(FeedbackViewSchema, { id: "f", kind: "COMMENT", receptionStatus: "OPEN", statusRevision: 0, statusChangedAt: "today", statusChangedByRole: null, createdAt: "today" }).ok).toBe(false);
  });
  it("enforces the FR-03 10,000 mm furniture boundary including 15,000 mm", () => {
    const document = (widthMm: number) => ({ snapshotSchemaVersion: 1, geometry: { version: 1, kind: "RECTANGLE", widthMm: 20_000, depthMm: 20_000 }, structures: [], furniture: [{ draftFurnitureId: "f", name: "f", note: null, widthMm, depthMm: 100, placement: { xMm: 0, yMm: 0, rotation: 0 } }], publication: { title: "", description: "" } });
    expect(decode(DraftDocumentV1Schema, document(10_000)).ok).toBe(true);
    expect(decode(DraftDocumentV1Schema, document(10_001)).ok).toBe(false);
    expect(decode(DraftDocumentV1Schema, document(15_000)).ok).toBe(false);
  });
});
