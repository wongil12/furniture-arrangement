import { createHash } from "node:crypto";
import type { LayoutSnapshotRecord } from "../drafts/model.js";
import { Tf03ApiError, clonePublic } from "../drafts/model.js";

export interface PreviewProfile { readonly previewProfileVersion: string; readonly rendererVersion: string; readonly defaultFurnitureHeightMm: number }
export interface PreviewProjection {
  readonly cacheKey: string;
  readonly room: { readonly widthMm: number; readonly depthMm: number };
  readonly furniturePrisms: readonly { readonly snapshotFurnitureId: string; readonly xMm: number; readonly yMm: number; readonly widthMm: number; readonly depthMm: number; readonly heightMm: number; readonly rotation: 0 | 90 | 180 | 270 }[];
  readonly disclaimer: "SIMPLIFIED_HEIGHT_PREVIEW";
}

/** Pure R4-A projection helper. It has no repository capability and cannot mutate a Snapshot. */
export function derivePreviewProjection(snapshot: LayoutSnapshotRecord, profile: PreviewProfile): PreviewProjection {
  if (snapshot.snapshotSchemaVersion !== 1 || snapshot.geometry.version !== 1 || snapshot.geometry.kind !== "RECTANGLE") throw new Tf03ApiError(409, "UNSUPPORTED_GEOMETRY_VERSION", "이 배치 버전을 미리 볼 수 없습니다.");
  if (!profile.previewProfileVersion || !profile.rendererVersion || !Number.isSafeInteger(profile.defaultFurnitureHeightMm) || profile.defaultFurnitureHeightMm <= 0) throw new Tf03ApiError(400, "VALIDATION_FAILED", "preview profile을 확인해 주세요.");
  const cacheKey = createHash("sha256").update(`${snapshot.id}\u0000${snapshot.geometry.version}\u0000${profile.previewProfileVersion}\u0000${profile.rendererVersion}`).digest("hex");
  return clonePublic({ cacheKey, room: { widthMm: snapshot.geometry.widthMm, depthMm: snapshot.geometry.depthMm }, furniturePrisms: snapshot.furniture.map((item) => ({ snapshotFurnitureId: item.snapshotFurnitureId, xMm: item.placement.xMm, yMm: item.placement.yMm, widthMm: item.widthMm, depthMm: item.depthMm, heightMm: profile.defaultFurnitureHeightMm, rotation: item.placement.rotation })), disclaimer: "SIMPLIFIED_HEIGHT_PREVIEW" });
}

