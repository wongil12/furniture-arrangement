import { validateDraftDocumentV1, type DraftDocumentV1 } from "@furniture-arrangement/domain/browser";

import { applyEditorControl, renderEditorPage } from "../components/index.js";
import { renderComparison, renderPublicPost } from "./community/index.js";
import { createEditorState, deleteSelectedObject, editorSaveRecovery, nudgeSelectedFurniture, reloadLatest, restoreEditorSaveRecovery, saveFailed, saveSnapshot, selectEditorObject, undoDelete } from "./editor/index.js";
import { reportReasonChoices, validateReport, validateWithdrawal, withdrawalPayload, withdrawalReasonChoices } from "./safety/index.js";

const document: DraftDocumentV1 = Object.freeze({ snapshotSchemaVersion: 1, geometry: Object.freeze({ version: 1, kind: "RECTANGLE", widthMm: 4_000, depthMm: 3_000 }), structures: Object.freeze([]), furniture: Object.freeze([{ draftFurnitureId: "desk", name: "책상", note: null, widthMm: 1_200, depthMm: 600, placement: Object.freeze({ xMm: 1_000, yMm: 1_200, rotation: 0 }) }]), publication: Object.freeze({ title: "거실", description: "설명" }) });

function expect(condition: unknown, message: string): void { if (!condition) throw new Error(message); }

export function runTf06Verification(): number {
  let assertions = 0;
  const check = (condition: unknown, message: string) => { expect(condition, message); assertions += 1; };
  const initial = createEditorState("draft-1", 3, document);
  check(initial.validation.publishable, "baseline document is publishable");
  const selected = selectEditorObject(initial, { kind: "furniture", id: "desk" });
  check(applyEditorControl(initial, { type: "select", selection: { kind: "furniture", id: "desk" } }, 0).selected?.id === "desk", "controller reducer selects canonical object-list item");
  const moved = nudgeSelectedFurniture(selected, "right", true);
  check(moved.document.furniture[0]!.placement.xMm === 1_100, "Shift+arrow nudge moves 100 mm");
  check(applyEditorControl(selected, { type: "nudge", direction: "down", accelerated: false }, 0).document.furniture[0]!.placement.yMm === 1_210, "controller keyboard action nudges selected furniture by 10 mm");
  check(applyEditorControl(selected, { type: "rotate" }, 0).document.furniture[0]!.placement.rotation === 90, "controller rotation action uses the existing reducer");
  const snapshot = saveSnapshot(moved);
  check(Object.isFrozen(snapshot.document) && snapshot.document.furniture[0]!.placement.xMm === 1_100, "save is an immutable intent snapshot");
  const deleted = deleteSelectedObject(moved, 1_000);
  check(deleted.document.furniture.length === 0 && deleted.selected === null, "delete clears selection atomically");
  check(!deleted.validation.publishable && deleted.undo !== null, "delete revalidates and opens bounded undo");
  const restored = undoDelete(deleted, 2_000);
  check(restored.document.furniture.length === 1 && restored.validation.publishable, "undo restores document and geometry validation");
  const conflict = saveFailed(restored, Object.freeze({ ok: false, kind: "conflict", code: "REVISION_CONFLICT", message: "충돌", action: "reload_latest", preserveInput: true }));
  check(conflict.document === restored.document && conflict.saveStatus === "conflict", "409 preserves local intent");
  const latest = reloadLatest(conflict, 4, document);
  check(latest.revision === 4 && latest.saveStatus === "clean", "explicit reload replaces local document");
  const recovery = editorSaveRecovery(restored, "/drafts/draft-1", "https://app.invalid");
  const recovered = restoreEditorSaveRecovery("draft-1", recovery);
  check(recovery.intendedAction === "SAVE_DRAFT" && recovered.ok && recovered.state.document.furniture[0]?.draftFurnitureId === "desk", "one-time auth recovery restores an immutable save intent but requires manual retry");
  check(restoreEditorSaveRecovery("draft-1", Object.freeze({ returnTo: "/drafts/draft-1", intendedAction: "SAVE_DRAFT", input: Object.freeze({ expectedRevision: 1, document: null }) })).ok === false, "corrupt recovered input fails closed");
  check(validateDraftDocumentV1(latest.document).publishable, "domain validation remains the geometry authority");
  const editor = renderEditorPage(restored);
  check(editor.includes("touch-action:none") && editor.includes("화살표"), "editor exposes touch and keyboard guidance");
  check(editor.includes("role=\"status\"") && editor.includes("min-block-size:44px"), "editor has live status and touch target CSS");
  check(editor.includes("data-editor-action=\"select\"") && editor.includes("data-editor-action=\"request-delete\""), "editor renders canonical DOM selection and named delete controls");
  check(editor.includes("책상, x 1100 밀리미터, y 1200 밀리미터, 0도"), "object-list button exposes coordinate and rotation text without Canvas");
  const deleteConfirm = renderEditorPage(restored, { pendingDelete: { kind: "furniture", id: "desk" } });
  check(deleteConfirm.includes("<dialog open") && deleteConfirm.includes("책상을 삭제할까요?") && deleteConfirm.indexOf("취소") < deleteConfirm.indexOf("editor:confirm-delete"), "delete confirmation has a named dialog with cancel before destructive activation");
  const post = renderPublicPost({ title: "배치", authorDisplayName: "작성자", description: "설명", feedbackCounts: { OPEN: 1, ACKNOWLEDGED: 0, PLANNED: 1, DECLINED: 0 } }, true);
  check(post.includes("반영 예정") && post.includes("공개 중단"), "post exposes feedback and safety controls");
  const comparison = renderComparison([{ furnitureId: "desk", name: "책상", changed: true, changeLabel: "이동", original: { xMm: 1_000, yMm: 1_200, rotation: 0 }, proposal: { xMm: 1_300, yMm: 1_400, rotation: 90 } }]);
  check(comparison.includes("role=\"tablist\"") && comparison.includes("가구 변경 목록"), "comparison has accessible compact tab affordance and text table");
  check(comparison.includes("id=\"comparison-original-tab\"") && comparison.includes("aria-controls=\"comparison-original-panel\"") && comparison.includes("role=\"tabpanel\""), "comparison binds tabs to named panels");
  check(comparison.includes("tabindex=\"0\"") && comparison.includes("tabindex=\"-1\"") && comparison.includes("data-comparison-tab"), "comparison renders a roving-tabstop activation surface");
  check(comparison.includes("1000 mm") && comparison.includes("1200 mm") && comparison.includes("1300 mm") && comparison.includes("1400 mm") && comparison.includes("90°"), "comparison text table includes original and proposal x/y/rotation values");
  check(comparison.includes("책상 가구 보기"), "comparison rows expose a keyboard-operable Canvas highlight action");
  check(withdrawalReasonChoices.map((choice) => choice.value).join(",") === "ACCIDENTAL_PUBLICATION,PRIVACY,NO_LONGER_WANTED,OTHER", "withdrawal choices exactly match approved TF-04 wire enums");
  check(reportReasonChoices.map((choice) => choice.value).join(",") === "PERSONAL_INFORMATION,HARASSMENT,SPAM,UNSAFE_CONTENT,COPYRIGHT,OTHER", "report choices exactly match approved TF-04 wire enums");
  check(validateWithdrawal("OTHER", "").valid === false && withdrawalPayload("NO_LONGER_WANTED", "").reasonCode === "NO_LONGER_WANTED", "withdrawal requires OTHER note only and emits approved wire value");
  check(validateReport("OTHER", "").valid === false && validateReport("SPAM", "ok").valid, "report validates OTHER details without rejecting normal report");
  return assertions;
}

const processLike = (globalThis as { readonly process?: { readonly argv?: readonly string[] } }).process;
if (processLike?.argv?.[1]?.endsWith("tf06-verification.js")) {
  console.log(`TF-06 verification: ${runTf06Verification()} assertions passed`);
}
