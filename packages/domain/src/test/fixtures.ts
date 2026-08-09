import type { DraftDocumentV1, FurnitureV1, StructureV1 } from "../browser/types.js";

const furniture = (id: string, xMm: number, yMm: number, widthMm = 100, depthMm = 100, rotation: 0 | 90 | 180 | 270 = 0): FurnitureV1 => ({ draftFurnitureId: id, name: id, note: null, widthMm, depthMm, placement: { xMm, yMm, rotation } });
const structure = (id: string, side: "TOP" | "RIGHT" | "BOTTOM" | "LEFT", offsetMm: number, widthMm: number): StructureV1 => ({ draftStructureId: id, kind: "DOOR", wallRef: { kind: "RECTANGLE_SIDE", side }, offsetMm, widthMm });
const document = (items: readonly FurnitureV1[], structures: readonly StructureV1[] = [], widthMm = 1_000, depthMm = 1_000): DraftDocumentV1 => ({ snapshotSchemaVersion: 1, geometry: { version: 1, kind: "RECTANGLE", widthMm, depthMm }, furniture: items, structures, publication: { title: "fixture", description: "" } });

export const geometryV1Fixtures = [
  { id: "GEO-V1-01", input: document([furniture("f1", 0, 0)]), conflicts: [] },
  { id: "GEO-V1-02", input: document(Array.from({ length: 20 }, (_, index) => furniture(`f${String(index + 1).padStart(2, "0")}`, index * 1_000, index * 1_000)), [], 20_000, 20_000), conflicts: [] },
  { id: "GEO-V1-03", input: document([furniture("f1", 900, 900)]), conflicts: [] },
  { id: "GEO-V1-04", input: document([furniture("f1", 901, 900)]), conflicts: ["OUT_OF_BOUNDS"] },
  { id: "GEO-V1-05", input: document([furniture("a", 0, 0), furniture("b", 100, 0)]), conflicts: [] },
  { id: "GEO-V1-06", input: document([furniture("a", 0, 0), furniture("b", 99, 0)]), conflicts: ["FURNITURE_OVERLAP"] },
  { id: "GEO-V1-07", input: document([furniture("f90", 900, 800, 200, 100, 90), furniture("f270", 0, 0, 200, 100, 270)]), conflicts: [] },
  { id: "GEO-V1-08", input: document([furniture("f1", 900, 900)], [structure("s1", "TOP", 0, 100)]), conflicts: [] },
  { id: "GEO-V1-09", input: document([furniture("f1", 0, 900)], [structure("s1", "TOP", 900, 100)]), conflicts: [] },
  { id: "GEO-V1-10", input: document([furniture("f1", 0, 900)], [structure("s1", "TOP", 901, 100)]), issues: ["OUT_OF_RANGE"] },
  { id: "GEO-V1-11", input: document([furniture("f1", 0, 800)], [structure("s1", "TOP", 0, 100)]), conflicts: [] },
  { id: "GEO-V1-12", input: document([furniture("f1", 0, 799)], [structure("s1", "TOP", 0, 100)]), conflicts: ["STRUCTURE_OVERLAP"] },
  { id: "GEO-V1-13", input: document([furniture("f1", 0, 900)], [structure("a", "TOP", 0, 100), structure("b", "TOP", 100, 100)]), conflicts: [] },
  { id: "GEO-V1-14", input: document([furniture("f1", 0, 900)], [structure("a", "TOP", 0, 100), structure("b", "TOP", 99, 100)]), conflicts: ["STRUCTURE_OVERLAP"] },
  { id: "GEO-V1-15", input: document([furniture("float", 0.5, 0), furniture("nan", Number.NaN, 0), furniture("string", "1" as unknown as number, 0), furniture("unsafe", Number.MAX_SAFE_INTEGER + 1, 0)]), issues: ["OUT_OF_RANGE", "OUT_OF_RANGE", "OUT_OF_RANGE", "OUT_OF_RANGE"] },
  { id: "GEO-V1-16", input: document([furniture("duplicate", 0, 0), furniture("duplicate", 200, 0)], [structure("duplicate", "TOP", 0, 100), structure("duplicate", "TOP", 200, 100)]), issues: ["DUPLICATE_ID", "DUPLICATE_ID"] },
  { id: "GEO-V1-17", input: document([furniture("f1", 900, 900)], [structure("a", "TOP", 0, 100), structure("b", "LEFT", 900, 100)]), conflicts: [] },
  { id: "GEO-V1-18", input: document([furniture("f1", 0, 0)], [structure("a", "TOP", 0, 100), structure("b", "LEFT", 900, 100)]), conflicts: ["STRUCTURE_OVERLAP", "STRUCTURE_OVERLAP"] },
  { id: "GEO-V1-19", input: document([furniture("f1", 900, 900)], [structure("a", "TOP", 800, 100), structure("b", "LEFT", 100, 100)]), conflicts: [] },
] as const;
