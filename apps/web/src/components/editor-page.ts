import { accessibleButton, escapeHtml, liveRegion, responsiveCss } from "../../../../packages/ui/src/accessibility.js";

import {
  beginSave,
  deleteSelectedObject,
  nudgeSelectedFurniture,
  rotateSelectedFurniture,
  saveSnapshot,
  selectEditorObject,
  undoDelete,
  renderEditorSvg,
  type DraftSelection,
  type EditorState,
  type SaveSnapshot,
} from "../features/editor/index.js";

type ObjectKind = Exclude<DraftSelection, null>["kind"];
export type EditorControlAction =
  | { readonly type: "select"; readonly selection: DraftSelection }
  | { readonly type: "nudge"; readonly direction: "up" | "right" | "down" | "left"; readonly accelerated: boolean }
  | { readonly type: "rotate" }
  | { readonly type: "delete" }
  | { readonly type: "undo" }
  | { readonly type: "save" };

export interface EditorPageView {
  readonly pendingDelete: DraftSelection;
}

export function applyEditorControl(state: EditorState, action: EditorControlAction, nowMs: number): EditorState {
  switch (action.type) {
    case "select": return selectEditorObject(state, action.selection);
    case "nudge": return nudgeSelectedFurniture(state, action.direction, action.accelerated);
    case "rotate": return rotateSelectedFurniture(state);
    case "delete": return deleteSelectedObject(state, nowMs);
    case "undo": return undoDelete(state, nowMs);
    case "save": return beginSave(state);
  }
}

function objectLabel(state: EditorState, selection: Exclude<DraftSelection, null>): string {
  if (selection.kind === "furniture") return state.document.furniture.find((item) => item.draftFurnitureId === selection.id)?.name ?? "가구";
  const structure = state.document.structures.find((item) => item.draftStructureId === selection.id);
  return structure ? `${structure.wallRef.side === "TOP" ? "위쪽" : structure.wallRef.side === "RIGHT" ? "오른쪽" : structure.wallRef.side === "BOTTOM" ? "아래쪽" : "왼쪽"} 벽 ${structure.kind === "DOOR" ? "문" : "창"}` : "구조 요소";
}

function selectButton(kind: ObjectKind, id: string, label: string, selected: boolean): string {
  return `<button type="button" class="fa-object-select" data-editor-action="select" data-editor-kind="${kind}" data-editor-id="${escapeHtml(id)}" aria-pressed="${selected}" data-editor-focus="${kind}:${escapeHtml(id)}">${escapeHtml(label)}</button>`;
}

function deleteButton(kind: ObjectKind, id: string, label: string): string {
  return `<button type="button" class="fa-button fa-button--destructive" data-editor-action="request-delete" data-editor-kind="${kind}" data-editor-id="${escapeHtml(id)}">${escapeHtml(`${label} 삭제`)}</button>`;
}

function furnitureSummary(state: EditorState, id: string): string {
  const item = state.document.furniture.find((candidate) => candidate.draftFurnitureId === id);
  if (!item) return "";
  return `${item.name}, x ${item.placement.xMm} 밀리미터, y ${item.placement.yMm} 밀리미터, ${item.placement.rotation}도`;
}

function renderObjectList(state: EditorState, kind: ObjectKind): string {
  const headingId = `editor-${kind}-heading`;
  const items = kind === "furniture"
    ? state.document.furniture.map((item) => {
      const selected = state.selected?.kind === "furniture" && state.selected.id === item.draftFurnitureId;
      const label = furnitureSummary(state, item.draftFurnitureId);
      return `<li>${selectButton("furniture", item.draftFurnitureId, label, selected)}${deleteButton("furniture", item.draftFurnitureId, item.name)}</li>`;
    }).join("")
    : state.document.structures.map((item) => {
      const selected = state.selected?.kind === "structure" && state.selected.id === item.draftStructureId;
      const label = `${item.kind === "DOOR" ? "문" : "창"}, ${item.wallRef.side} 벽, 시작점에서 ${item.offsetMm} 밀리미터, 폭 ${item.widthMm} 밀리미터`;
      return `<li>${selectButton("structure", item.draftStructureId, label, selected)}${deleteButton("structure", item.draftStructureId, objectLabel(state, { kind: "structure", id: item.draftStructureId }))}</li>`;
    }).join("");
  return `<section aria-labelledby="${headingId}"><h2 id="${headingId}" tabindex="-1" data-editor-list-heading="${kind}">${kind === "furniture" ? "가구" : "구조"}</h2><ul>${items || `<li>${kind === "furniture" ? "가구가 없습니다." : "문 또는 창이 없습니다."}</li>`}</ul></section>`;
}

function renderInspector(state: EditorState): string {
  if (!state.selected) return `<aside aria-labelledby="editor-inspector-heading"><h2 id="editor-inspector-heading">속성</h2><p>목록 또는 도면에서 객체를 선택하면 위치와 회전을 확인하고 조작할 수 있습니다.</p></aside>`;
  const label = objectLabel(state, state.selected);
  if (state.selected.kind === "structure") return `<aside aria-labelledby="editor-inspector-heading"><h2 id="editor-inspector-heading">${escapeHtml(label)} 속성</h2><p>구조 요소의 값은 목록에서 읽을 수 있습니다.</p>${deleteButton("structure", state.selected.id, label)}</aside>`;
  const item = state.document.furniture.find((candidate) => candidate.draftFurnitureId === state.selected?.id);
  if (!item) return `<aside aria-labelledby="editor-inspector-heading"><h2 id="editor-inspector-heading">속성</h2></aside>`;
  return `<aside aria-labelledby="editor-inspector-heading"><h2 id="editor-inspector-heading">${escapeHtml(item.name)} 속성</h2><dl><dt>x</dt><dd>${item.placement.xMm} mm</dd><dt>y</dt><dd>${item.placement.yMm} mm</dd><dt>회전</dt><dd>${item.placement.rotation}°</dd></dl>${accessibleButton("오른쪽으로 90° 회전", { action: "editor:rotate" })}${deleteButton("furniture", item.draftFurnitureId, item.name)}</aside>`;
}

function renderDeleteDialog(state: EditorState, pendingDelete: DraftSelection): string {
  if (!pendingDelete) return "";
  const label = objectLabel(state, pendingDelete);
  return `<dialog open aria-modal="true" aria-labelledby="editor-delete-title" aria-describedby="editor-delete-description"><h2 id="editor-delete-title">${escapeHtml(label)}을 삭제할까요?</h2><p id="editor-delete-description">현재 Draft에서 제거됩니다. 삭제 뒤 잠시 실행 취소할 수 있으며, 저장하면 복구할 수 없습니다.</p>${accessibleButton("취소", { action: "editor:cancel-delete" })}${accessibleButton("삭제", { action: "editor:confirm-delete", destructive: true })}</dialog>`;
}

export function renderEditorPage(state: EditorState, view: EditorPageView = { pendingDelete: null }): string {
  const undo = state.undo ? accessibleButton("실행 취소", { action: "editor:undo" }) : "";
  const error = state.failure ? `<p role="alert">${escapeHtml(state.failure.message)}</p>` : "";
  return `<style>${responsiveCss}</style><main class="fa-editor-grid" data-editor-root="true"><h1 tabindex="-1">배치 편집</h1><aside aria-label="객체 목록">${renderObjectList(state, "structure")}${renderObjectList(state, "furniture")}</aside>${renderEditorSvg(state.document, { selected: state.selected, validation: state.validation })}${renderInspector(state)}<footer>${accessibleButton("저장", { action: "editor:save", disabled: state.saveStatus === "saving" })}${undo}${error}${liveRegion(state.liveMessage)}</footer>${renderDeleteDialog(state, view.pendingDelete)}</main>`;
}

export interface EditorPageControllerOptions {
  readonly onStateChange?: (state: EditorState) => void;
  readonly onSave?: (snapshot: SaveSnapshot) => void;
  readonly now?: () => number;
}

/**
 * Framework-free event boundary for a mounted TF-06 editor. It deliberately
 * delegates events from the root, so a render cannot leave action markup inert.
 */
export class EditorPageController {
  private state: EditorState;
  private pendingDelete: DraftSelection = null;
  private lastDeleteTrigger: string | null = null;
  private focusAfterRender: string | null = null;
  private readonly now: () => number;

  public constructor(private readonly root: HTMLElement, initial: EditorState, private readonly options: EditorPageControllerOptions = {}) {
    this.state = initial;
    this.now = options.now ?? (() => Date.now());
    root.addEventListener("click", this.onClick);
    root.addEventListener("keydown", this.onKeyDown);
    root.addEventListener("pointerup", this.onPointerUp);
    this.refresh();
  }

  public getState(): EditorState { return this.state; }

  public destroy(): void {
    this.root.removeEventListener("click", this.onClick);
    this.root.removeEventListener("keydown", this.onKeyDown);
    this.root.removeEventListener("pointerup", this.onPointerUp);
  }

  private refresh(): void {
    this.root.innerHTML = renderEditorPage(this.state, { pendingDelete: this.pendingDelete });
    this.options.onStateChange?.(this.state);
    if (this.focusAfterRender) {
      this.root.querySelector<HTMLElement>(this.focusAfterRender)?.focus();
      this.focusAfterRender = null;
    }
  }

  private select(kind: ObjectKind, id: string): void {
    this.state = applyEditorControl(this.state, { type: "select", selection: { kind, id } }, this.now());
    this.focusAfterRender = `[data-editor-focus="${CSS.escape(`${kind}:${id}`)}"]`;
    this.refresh();
  }

  private deleteFocusTarget(selection: Exclude<DraftSelection, null>): string {
    const ids = selection.kind === "furniture" ? this.state.document.furniture.map((item) => item.draftFurnitureId) : this.state.document.structures.map((item) => item.draftStructureId);
    const index = ids.indexOf(selection.id);
    const adjacent = ids[index + 1] ?? ids[index - 1];
    return adjacent ? `[data-editor-focus="${CSS.escape(`${selection.kind}:${adjacent}`)}"]` : `[data-editor-list-heading="${selection.kind}"]`;
  }

  private requestDelete(kind: ObjectKind, id: string): void {
    this.pendingDelete = { kind, id };
    this.lastDeleteTrigger = `[data-editor-action="request-delete"][data-editor-kind="${kind}"][data-editor-id="${CSS.escape(id)}"]`;
    this.focusAfterRender = `[data-action="editor:cancel-delete"]`;
    this.refresh();
  }

  private confirmDelete(): void {
    if (!this.pendingDelete) return;
    const selection = this.pendingDelete;
    this.state = applyEditorControl(this.state, { type: "select", selection }, this.now());
    this.focusAfterRender = this.deleteFocusTarget(selection);
    this.state = applyEditorControl(this.state, { type: "delete" }, this.now());
    this.pendingDelete = null;
    this.refresh();
  }

  private activate(action: string, target: HTMLElement): void {
    if (action === "select") {
      const kind = target.dataset.editorKind;
      const id = target.dataset.editorId;
      if ((kind === "furniture" || kind === "structure") && id) this.select(kind, id);
      return;
    }
    if (action === "request-delete") {
      const kind = target.dataset.editorKind;
      const id = target.dataset.editorId;
      if ((kind === "furniture" || kind === "structure") && id) this.requestDelete(kind, id);
      return;
    }
    if (action === "editor:cancel-delete") {
      this.pendingDelete = null;
      this.focusAfterRender = this.lastDeleteTrigger;
      this.refresh();
      return;
    }
    if (action === "editor:confirm-delete") { this.confirmDelete(); return; }
    if (action === "editor:undo") {
      this.state = applyEditorControl(this.state, { type: "undo" }, this.now());
      this.refresh();
      return;
    }
    if (action === "editor:rotate") {
      this.state = applyEditorControl(this.state, { type: "rotate" }, this.now());
      this.refresh();
      return;
    }
    if (action === "editor:save") {
      this.state = applyEditorControl(this.state, { type: "save" }, this.now());
      this.options.onSave?.(saveSnapshot(this.state));
      this.refresh();
    }
  }

  private readonly onClick = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-editor-action], [data-action]") : null;
    const action = target?.dataset.editorAction ?? target?.dataset.action;
    if (target && action) this.activate(action, target);
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-editor-select-kind][data-editor-select-id]") : null;
    const kind = target?.dataset.editorSelectKind;
    const id = target?.dataset.editorSelectId;
    if ((kind === "furniture" || kind === "structure") && id) this.select(kind, id);
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
    if (event.key === "Escape" && this.pendingDelete) {
      event.preventDefault();
      this.activate("editor:cancel-delete", event.currentTarget as HTMLElement);
      return;
    }
    const direction = event.key === "ArrowUp" ? "up" : event.key === "ArrowRight" ? "right" : event.key === "ArrowDown" ? "down" : event.key === "ArrowLeft" ? "left" : null;
    if (!direction) return;
    event.preventDefault();
    this.state = applyEditorControl(this.state, { type: "nudge", direction, accelerated: event.shiftKey }, this.now());
    this.refresh();
  };
}

export function mountEditorPage(root: HTMLElement, initial: EditorState, options: EditorPageControllerOptions = {}): EditorPageController {
  return new EditorPageController(root, initial, options);
}
