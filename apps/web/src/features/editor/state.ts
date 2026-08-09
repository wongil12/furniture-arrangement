import { validateDraftDocumentV1, type DraftDocumentV1, type FurnitureV1, type Rotation, type StructureV1, type ValidationSummary } from "@furniture-arrangement/domain/browser";

import { immutableJsonSnapshot } from "../../lib/api/idempotency.js";
import type { ApiFailure, IdempotencyIntent, JsonValue } from "../../lib/api/types.js";

export type SaveStatus = "clean" | "dirty" | "saving" | "saved" | "failed" | "conflict";
export type DraftSelection = { readonly kind: "furniture"; readonly id: string } | { readonly kind: "structure"; readonly id: string } | null;

export interface DeletedObject {
  readonly selection: Exclude<DraftSelection, null>;
  readonly document: DraftDocumentV1;
  readonly expiresAtMs: number;
}

export interface EditorState {
  readonly draftId: string;
  readonly revision: number;
  readonly document: DraftDocumentV1;
  readonly validation: ValidationSummary;
  readonly selected: DraftSelection;
  readonly saveStatus: SaveStatus;
  readonly failure: ApiFailure | null;
  readonly undo: DeletedObject | null;
  readonly liveMessage: string;
}

export interface SaveSnapshot {
  readonly draftId: string;
  readonly revision: number;
  readonly document: DraftDocumentV1;
}

function validation(document: DraftDocumentV1): ValidationSummary {
  return validateDraftDocumentV1(document);
}

function replace(state: EditorState, document: DraftDocumentV1, selected = state.selected, message = "저장되지 않은 변경"): EditorState {
  return Object.freeze({ ...state, document, validation: validation(document), selected, saveStatus: "dirty", failure: null, liveMessage: message });
}

function replaceFurniture(document: DraftDocumentV1, furniture: readonly FurnitureV1[]): DraftDocumentV1 {
  return Object.freeze({ ...document, furniture: Object.freeze([...furniture]) });
}

function replaceStructures(document: DraftDocumentV1, structures: readonly StructureV1[]): DraftDocumentV1 {
  return Object.freeze({ ...document, structures: Object.freeze([...structures]) });
}

export function createEditorState(draftId: string, revision: number, document: DraftDocumentV1): EditorState {
  return Object.freeze({ draftId, revision, document, validation: validation(document), selected: null, saveStatus: "clean", failure: null, undo: null, liveMessage: "저장됨" });
}

export function selectEditorObject(state: EditorState, selected: DraftSelection): EditorState {
  return Object.freeze({ ...state, selected });
}

export function updateFurniturePlacement(state: EditorState, id: string, placement: FurnitureV1["placement"]): EditorState {
  const furniture = state.document.furniture.map((item) => item.draftFurnitureId === id ? Object.freeze({ ...item, placement: Object.freeze({ ...placement }) }) : item);
  if (!furniture.some((item) => item.draftFurnitureId === id)) return state;
  return replace(state, replaceFurniture(state.document, furniture), { kind: "furniture", id });
}

export function nudgeSelectedFurniture(state: EditorState, direction: "up" | "right" | "down" | "left", accelerated = false): EditorState {
  if (state.selected?.kind !== "furniture") return state;
  const amount = accelerated ? 100 : 10;
  const current = state.document.furniture.find((item) => item.draftFurnitureId === state.selected?.id);
  if (!current) return state;
  const offset = direction === "up" ? [0, -amount] : direction === "right" ? [amount, 0] : direction === "down" ? [0, amount] : [-amount, 0];
  return updateFurniturePlacement(state, current.draftFurnitureId, { ...current.placement, xMm: current.placement.xMm + offset[0]!, yMm: current.placement.yMm + offset[1]! });
}

export function rotateSelectedFurniture(state: EditorState, direction: "clockwise" | "counterclockwise" = "clockwise"): EditorState {
  if (state.selected?.kind !== "furniture") return state;
  const current = state.document.furniture.find((item) => item.draftFurnitureId === state.selected?.id);
  if (!current) return state;
  const amount = direction === "clockwise" ? 90 : 270;
  const rotation = ((current.placement.rotation + amount) % 360) as Rotation;
  return updateFurniturePlacement(state, current.draftFurnitureId, { ...current.placement, rotation });
}

export function deleteSelectedObject(state: EditorState, nowMs: number): EditorState {
  if (!state.selected) return state;
  const selected = state.selected;
  const exists = selected.kind === "furniture"
    ? state.document.furniture.some((item) => item.draftFurnitureId === selected.id)
    : state.document.structures.some((item) => item.draftStructureId === selected.id);
  if (!exists) return state;
  const document = selected.kind === "furniture"
    ? replaceFurniture(state.document, state.document.furniture.filter((item) => item.draftFurnitureId !== selected.id))
    : replaceStructures(state.document, state.document.structures.filter((item) => item.draftStructureId !== selected.id));
  const next = replace(state, document, null, "삭제했습니다. 10초 안에 실행 취소할 수 있습니다.");
  return Object.freeze({ ...next, undo: Object.freeze({ selection: selected, document: state.document, expiresAtMs: nowMs + 10_000 }) });
}

export function undoDelete(state: EditorState, nowMs: number): EditorState {
  if (!state.undo || nowMs > state.undo.expiresAtMs) return Object.freeze({ ...state, undo: null });
  const restored = replace(state, state.undo.document, state.undo.selection, "삭제를 실행 취소했습니다.");
  return Object.freeze({ ...restored, undo: null });
}

export function clearUndo(state: EditorState): EditorState {
  return state.undo ? Object.freeze({ ...state, undo: null }) : state;
}

export function beginSave(state: EditorState): EditorState {
  return Object.freeze({ ...state, saveStatus: "saving", failure: null, undo: null, liveMessage: "저장 중…" });
}

export function saveSnapshot(state: EditorState): SaveSnapshot {
  // The domain document is a JSON-only contract. The API client's snapshotter
  // rejects anything else at runtime; the cast bridges its index-signature type.
  const document = immutableJsonSnapshot(state.document as unknown as JsonValue) as unknown as DraftDocumentV1;
  return Object.freeze({ draftId: state.draftId, revision: state.revision, document });
}

export function saveIntent(state: EditorState, createIntent: <T extends JsonValue>(operation: string, payload: T) => IdempotencyIntent<T>): IdempotencyIntent {
  const snapshot = saveSnapshot(state);
  return createIntent("REPLACE_DRAFT", { expectedRevision: snapshot.revision, document: snapshot.document } as unknown as JsonValue);
}

export function saveSucceeded(state: EditorState, revision: number): EditorState {
  return Object.freeze({ ...state, revision, saveStatus: "saved", failure: null, undo: null, liveMessage: "저장되었습니다." });
}

export function saveFailed(state: EditorState, failure: ApiFailure): EditorState {
  return Object.freeze({ ...state, saveStatus: failure.kind === "conflict" ? "conflict" : "failed", failure, liveMessage: failure.message });
}

/** Deliberately only called after the user confirms loss of the local document. */
export function reloadLatest(state: EditorState, revision: number, document: DraftDocumentV1): EditorState {
  return Object.freeze({ ...createEditorState(state.draftId, revision, document), liveMessage: "최신본을 열었습니다." });
}
