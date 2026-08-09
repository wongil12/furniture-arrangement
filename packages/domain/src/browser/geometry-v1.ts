import type { DomainConflict, DraftDocumentV1, FurnitureV1, GeometryV1, RectangleSide, StructureV1, ValidationIssue, ValidationSummary } from "./types.js";

const MIN_ROOM_MM = 1_000;
const MAX_ROOM_MM = 20_000;
const MIN_ITEM_MM = 100;
const MAX_ITEM_MM = 10_000;
const KEEP_CLEAR_MM = 800;

interface Rect { readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number }

const safe = (value: number): boolean => Number.isSafeInteger(value);
const positiveOverlap = (a: Rect, b: Rect): boolean => Math.max(a.x1, b.x1) < Math.min(a.x2, b.x2) && Math.max(a.y1, b.y1) < Math.min(a.y2, b.y2);
const pair = (a: string, b: string): readonly [string, string] => a < b ? [a, b] : [b, a];

export function occupiedRect(item: FurnitureV1): Rect {
  const swap = item.placement.rotation === 90 || item.placement.rotation === 270;
  const width = swap ? item.depthMm : item.widthMm;
  const depth = swap ? item.widthMm : item.depthMm;
  return { x1: item.placement.xMm, y1: item.placement.yMm, x2: item.placement.xMm + width, y2: item.placement.yMm + depth };
}

function wallLength(geometry: GeometryV1, side: RectangleSide): number {
  return side === "TOP" || side === "BOTTOM" ? geometry.widthMm : geometry.depthMm;
}

export function keepClearRect(geometry: GeometryV1, structure: StructureV1): Rect {
  const { side } = structure.wallRef;
  const start = structure.offsetMm;
  const end = start + structure.widthMm;
  switch (side) {
    case "TOP": return { x1: start, y1: 0, x2: end, y2: Math.min(KEEP_CLEAR_MM, geometry.depthMm) };
    case "RIGHT": return { x1: Math.max(0, geometry.widthMm - KEEP_CLEAR_MM), y1: start, x2: geometry.widthMm, y2: end };
    case "BOTTOM": return { x1: geometry.widthMm - end, y1: Math.max(0, geometry.depthMm - KEEP_CLEAR_MM), x2: geometry.widthMm - start, y2: geometry.depthMm };
    case "LEFT": return { x1: 0, y1: geometry.depthMm - end, x2: Math.min(KEEP_CLEAR_MM, geometry.widthMm), y2: geometry.depthMm - start };
  }
}

export function validateDraftDocumentV1(document: DraftDocumentV1): ValidationSummary {
  const issues: ValidationIssue[] = [];
  const conflicts: DomainConflict[] = [];
  const geometry = document.geometry;
  if (!geometry) issues.push({ path: "document.geometry", code: "GEOMETRY_REQUIRED", severity: "ERROR" });
  if (geometry && (!safe(geometry.widthMm) || !safe(geometry.depthMm) || geometry.widthMm < MIN_ROOM_MM || geometry.widthMm > MAX_ROOM_MM || geometry.depthMm < MIN_ROOM_MM || geometry.depthMm > MAX_ROOM_MM)) {
    issues.push({ path: "document.geometry", code: "OUT_OF_RANGE", severity: "ERROR" });
  }
  if (document.furniture.length === 0) issues.push({ path: "document.furniture", code: "FURNITURE_REQUIRED", severity: "ERROR" });
  const furnitureIds = new Set<string>();
  for (const item of document.furniture) {
    if (furnitureIds.has(item.draftFurnitureId)) issues.push({ path: "document.furniture", code: "DUPLICATE_ID", severity: "ERROR" });
    furnitureIds.add(item.draftFurnitureId);
    const rect = occupiedRect(item);
    if (![item.widthMm, item.depthMm, item.placement.xMm, item.placement.yMm, rect.x2, rect.y2].every(safe) || item.widthMm < MIN_ITEM_MM || item.widthMm > MAX_ITEM_MM || item.depthMm < MIN_ITEM_MM || item.depthMm > MAX_ITEM_MM) issues.push({ path: `document.furniture.${item.draftFurnitureId}`, code: "OUT_OF_RANGE", severity: "ERROR" });
  }
  const structureIds = new Set<string>();
  for (const item of document.structures) {
    if (structureIds.has(item.draftStructureId)) issues.push({ path: "document.structures", code: "DUPLICATE_ID", severity: "ERROR" });
    structureIds.add(item.draftStructureId);
    if (!safe(item.offsetMm) || !safe(item.widthMm) || !safe(item.offsetMm + item.widthMm) || item.offsetMm < 0 || item.widthMm < MIN_ITEM_MM || (geometry && item.offsetMm + item.widthMm > wallLength(geometry, item.wallRef.side))) issues.push({ path: `document.structures.${item.draftStructureId}`, code: "OUT_OF_RANGE", severity: "ERROR" });
  }
  if (geometry) {
    const furnishings = [...document.furniture].sort((a, b) => a.draftFurnitureId.localeCompare(b.draftFurnitureId));
    const structures = [...document.structures].sort((a, b) => a.draftStructureId.localeCompare(b.draftStructureId));
    for (const item of furnishings) {
      const rect = occupiedRect(item);
      if (rect.x1 < 0 || rect.y1 < 0 || rect.x2 > geometry.widthMm || rect.y2 > geometry.depthMm) conflicts.push({ code: "OUT_OF_BOUNDS", sourceId: item.draftFurnitureId, targetId: "ROOM" });
    }
    for (let i = 0; i < furnishings.length; i++) for (let j = i + 1; j < furnishings.length; j++) if (positiveOverlap(occupiedRect(furnishings[i]!), occupiedRect(furnishings[j]!))) {
      const [sourceId, targetId] = pair(furnishings[i]!.draftFurnitureId, furnishings[j]!.draftFurnitureId); conflicts.push({ code: "FURNITURE_OVERLAP", sourceId, targetId });
    }
    for (let i = 0; i < structures.length; i++) for (let j = i + 1; j < structures.length; j++) if (structures[i]!.wallRef.side === structures[j]!.wallRef.side && positiveOverlap(keepClearRect(geometry, structures[i]!), keepClearRect(geometry, structures[j]!))) {
      const [sourceId, targetId] = pair(structures[i]!.draftStructureId, structures[j]!.draftStructureId); conflicts.push({ code: "STRUCTURE_OVERLAP", sourceId, targetId });
    }
    for (const furniture of furnishings) for (const structure of structures) if (positiveOverlap(occupiedRect(furniture), keepClearRect(geometry, structure))) conflicts.push({ code: "STRUCTURE_OVERLAP", sourceId: furniture.draftFurnitureId, targetId: structure.draftStructureId });
  }
  issues.sort((a, b) => `${a.code}\0${a.path}`.localeCompare(`${b.code}\0${b.path}`));
  conflicts.sort((a, b) => `${a.code}\0${a.sourceId}\0${a.targetId}`.localeCompare(`${b.code}\0${b.sourceId}\0${b.targetId}`));
  return { publishable: issues.length === 0 && conflicts.length === 0, issues, conflicts };
}
