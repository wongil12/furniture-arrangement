import { occupiedRect, type DraftDocumentV1, type ValidationSummary } from "@furniture-arrangement/domain/browser";
import { escapeHtml } from "../../../../../packages/ui/src/accessibility.js";

import type { DraftSelection } from "./state.js";

export interface EditorSvgOptions {
  readonly selected?: DraftSelection;
  readonly validation?: ValidationSummary;
  readonly title?: string;
}

export function renderEditorSvg(document: DraftDocumentV1, options: EditorSvgOptions = {}): string {
  const geometry = document.geometry;
  if (!geometry) return `<section class="fa-canvas" aria-label="배치 캔버스"><p>방 크기를 입력하면 배치를 표시합니다.</p></section>`;
  const conflicts = options.validation?.conflicts ?? [];
  const furniture = document.furniture.map((item) => {
    const rect = occupiedRect(item);
    const selected = options.selected?.kind === "furniture" && options.selected.id === item.draftFurnitureId;
    const invalid = conflicts.some((conflict) => conflict.sourceId === item.draftFurnitureId || conflict.targetId === item.draftFurnitureId);
    // The SVG is a visual aid only. The canonical keyboard controls are the
    // DOM object list and Inspector; pointer/touch selection is delegated by
    // the editor controller from this stable data attribute.
    return `<g data-editor-select-kind="furniture" data-editor-select-id="${escapeHtml(item.draftFurnitureId)}"><rect x="${rect.x1}" y="${rect.y1}" width="${rect.x2 - rect.x1}" height="${rect.y2 - rect.y1}" class="fa-furniture${selected ? " is-selected" : ""}${invalid ? " is-invalid" : ""}"/><text x="${rect.x1 + 20}" y="${rect.y1 + 30}">${escapeHtml(item.name)}</text></g>`;
  }).join("");
  const structures = document.structures.map((item) => `<line class="fa-structure" data-editor-select-kind="structure" data-editor-select-id="${escapeHtml(item.draftStructureId)}" />`).join("");
  return `<section class="fa-canvas" aria-label="${escapeHtml(options.title ?? "배치 캔버스")}" data-input="pointer touch keyboard"><svg viewBox="0 0 ${geometry.widthMm} ${geometry.depthMm}" role="img" aria-label="${escapeHtml(options.title ?? "방과 가구 배치")}"><rect class="fa-room" x="0" y="0" width="${geometry.widthMm}" height="${geometry.depthMm}"/>${structures}${furniture}</svg><p>이 도면은 보조 시각화입니다. 같은 선택과 조작은 가구 목록과 속성에서 사용할 수 있습니다.</p><p>선택한 가구는 화살표로 10 mm, Shift+화살표로 100 mm 이동합니다.</p></section>`;
}
