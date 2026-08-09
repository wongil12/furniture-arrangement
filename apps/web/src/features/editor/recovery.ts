import { DraftDocumentV1Schema, decode } from "@furniture-arrangement/contracts/browser";
import type { DraftDocumentV1 } from "@furniture-arrangement/domain/browser";

import { createRecoveryContext, type AuthRecoveryContext } from "../auth/index.js";
import type { JsonValue } from "../../lib/api/types.js";
import { createEditorState, type EditorState } from "./state.js";

interface SavedDraftRecoveryInput extends Readonly<Record<string, JsonValue>> {
  readonly expectedRevision: number;
  readonly document: JsonValue;
}

function isSavedDraftRecoveryInput(value: JsonValue | undefined): value is JsonValue & SavedDraftRecoveryInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Readonly<Record<string, unknown>>;
  const revision = record.expectedRevision;
  return Object.keys(record).length === 2 && typeof revision === "number" && Number.isSafeInteger(revision) && revision >= 0 && "document" in record;
}

/**
 * TF-08 persists this immutable context once before navigation. TF-06 restores
 * it only after the auth reducer has consumed that record; callers must show a
 * manual save/retry control rather than replaying a mutation automatically.
 */
export function editorSaveRecovery(state: EditorState, returnTo: string, origin: string): AuthRecoveryContext {
  return createRecoveryContext(returnTo, origin, "SAVE_DRAFT", {
    expectedRevision: state.revision,
    document: state.document,
  } as unknown as JsonValue);
}

export type RecoveredEditorSave =
  | { readonly ok: true; readonly state: EditorState; readonly message: string }
  | { readonly ok: false; readonly message: string };

export function restoreEditorSaveRecovery(draftId: string, recovery: AuthRecoveryContext): RecoveredEditorSave {
  if (recovery.intendedAction !== "SAVE_DRAFT" || !isSavedDraftRecoveryInput(recovery.input)) {
    return Object.freeze({ ok: false, message: "저장하던 내용을 자동으로 복원할 수 없습니다. 최신본을 열어 다시 시도해 주세요." });
  }
  const decoded = decode<DraftDocumentV1>(DraftDocumentV1Schema, recovery.input.document);
  if (!decoded.ok) return Object.freeze({ ok: false, message: "저장하던 내용의 형식을 확인할 수 없습니다. 최신본을 열어 다시 시도해 주세요." });
  return Object.freeze({ ok: true, state: createEditorState(draftId, recovery.input.expectedRevision, decoded.value), message: "저장하던 내용을 복원했습니다. 저장을 다시 선택해 주세요." });
}
