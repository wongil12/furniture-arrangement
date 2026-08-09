import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { canonicalJson, sha256Hex, trimPlainText, validateDraftDocumentV1 } from "../browser/index.js";
import { geometryV1Fixtures } from "./fixtures.js";

describe("GEO-V1 fixtures", () => {
  for (const fixture of geometryV1Fixtures) it(fixture.id, () => {
    const result = validateDraftDocumentV1(fixture.input);
    if ("conflicts" in fixture) expect(result.conflicts.map(({ code }) => code)).toEqual(fixture.conflicts);
    if ("issues" in fixture) expect(result.issues.map(({ code }) => code)).toEqual(fixture.issues);
  });
});

describe("HASH-01~04", () => {
  it("canonicalizes key order and trimmed text", async () => {
    expect(canonicalJson({ b: 2, a: 1 })).toBe('{"a":1,"b":2}');
    expect(await sha256Hex({ b: 2, a: 1 })).toBe(await sha256Hex({ a: 1, b: 2 }));
    expect(await sha256Hex({ value: trimPlainText(" room ") })).toBe(await sha256Hex({ value: "room" }));
  });
  it("changes for semantic version/content/array order and preserves Unicode code points", async () => {
    expect(await sha256Hex({ version: 1 })).not.toBe(await sha256Hex({ version: 2 }));
    expect(await sha256Hex({ value: "room" })).not.toBe(await sha256Hex({ value: "rooms" }));
    expect(await sha256Hex({ values: [1, 2] })).not.toBe(await sha256Hex({ values: [2, 1] }));
    expect(await sha256Hex({ value: "é" })).not.toBe(await sha256Hex({ value: "é" }));
  });
});

describe("GEO-V1 property boundary", () => {
  it("checks 10,000 deterministic valid and 1 mm out-of-bounds rectangles", () => {
    fc.assert(fc.property(
      fc.integer({ min: 1_000, max: 20_000 }),
      fc.integer({ min: 1_000, max: 20_000 }),
      fc.integer({ min: 100, max: 1_000 }),
      fc.integer({ min: 100, max: 1_000 }),
      (roomWidth, roomDepth, requestedWidth, requestedDepth) => {
        const width = Math.min(requestedWidth, roomWidth);
        const depth = Math.min(requestedDepth, roomDepth);
        const base = {
          snapshotSchemaVersion: 1 as const,
          geometry: { version: 1 as const, kind: "RECTANGLE" as const, widthMm: roomWidth, depthMm: roomDepth },
          structures: [],
          publication: { title: "property", description: "" }
        };
        const item = (xMm: number) => ({ draftFurnitureId: "f", name: "f", note: null, widthMm: width, depthMm: depth, placement: { xMm, yMm: roomDepth - depth, rotation: 0 as const } });
        const valid = { ...base, furniture: [item(roomWidth - width)] };
        const invalid = { ...base, furniture: [item(roomWidth - width + 1)] };
        return validateDraftDocumentV1(valid).conflicts.length === 0 && validateDraftDocumentV1(invalid).conflicts.some(({ code }) => code === "OUT_OF_BOUNDS");
      }
    ), { numRuns: 10_000, seed: 20_260_809 });
  });
});

describe("FR-03 furniture dimensions", () => {
  const document = (widthMm: number) => ({
    snapshotSchemaVersion: 1 as const,
    geometry: { version: 1 as const, kind: "RECTANGLE" as const, widthMm: 20_000, depthMm: 20_000 },
    structures: [],
    furniture: [{ draftFurnitureId: "f", name: "f", note: null, widthMm, depthMm: 100, placement: { xMm: 0, yMm: 0, rotation: 0 as const } }],
    publication: { title: "boundary", description: "" }
  });

  it("accepts 10,000 mm and rejects 10,001/15,000 mm as not publishable", () => {
    expect(validateDraftDocumentV1(document(10_000))).toMatchObject({ publishable: true, issues: [] });
    expect(validateDraftDocumentV1(document(10_001))).toMatchObject({ publishable: false, issues: [{ code: "OUT_OF_RANGE" }] });
    expect(validateDraftDocumentV1(document(15_000))).toMatchObject({ publishable: false, issues: [{ code: "OUT_OF_RANGE" }] });
  });
});
