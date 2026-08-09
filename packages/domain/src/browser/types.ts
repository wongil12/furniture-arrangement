export type Rotation = 0 | 90 | 180 | 270;
export type RectangleSide = "TOP" | "RIGHT" | "BOTTOM" | "LEFT";

export interface GeometryV1 {
  readonly version: 1;
  readonly kind: "RECTANGLE";
  readonly widthMm: number;
  readonly depthMm: number;
}

export interface StructureV1 {
  readonly draftStructureId: string;
  readonly kind: "DOOR" | "WINDOW";
  readonly wallRef: { readonly kind: "RECTANGLE_SIDE"; readonly side: RectangleSide };
  readonly offsetMm: number;
  readonly widthMm: number;
}

export interface FurnitureV1 {
  readonly draftFurnitureId: string;
  readonly name: string;
  readonly note: string | null;
  readonly widthMm: number;
  readonly depthMm: number;
  readonly placement: { readonly xMm: number; readonly yMm: number; readonly rotation: Rotation };
}

export interface DraftDocumentV1 {
  readonly snapshotSchemaVersion: 1;
  readonly geometry: GeometryV1 | null;
  readonly structures: readonly StructureV1[];
  readonly furniture: readonly FurnitureV1[];
  readonly publication: { readonly title: string; readonly description: string };
}

export type ConflictCode = "OUT_OF_BOUNDS" | "FURNITURE_OVERLAP" | "STRUCTURE_OVERLAP";
export interface DomainConflict {
  readonly code: ConflictCode;
  readonly sourceId: string;
  readonly targetId: string;
}
export interface ValidationIssue {
  readonly path: string;
  readonly code: string;
  readonly severity: "ERROR";
}
export interface ValidationSummary {
  readonly publishable: boolean;
  readonly issues: readonly ValidationIssue[];
  readonly conflicts: readonly DomainConflict[];
}
