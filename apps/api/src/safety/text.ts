import { ApiFault } from "../ops/index.js";

export function codePointLength(value: string): number {
  return [...value].length;
}

export function normalizePlainText(value: string, maxCodePoints: number, options: { readonly allowEmpty: boolean; readonly errorCode?: "WITHDRAW_REASON_NOTE_INVALID" } = { allowEmpty: false }): string {
  const normalized = value.trim();
  const length = codePointLength(normalized);
  if ((!options.allowEmpty && length === 0) || length > maxCodePoints || /[<>]/u.test(normalized)) {
    throw new ApiFault(422, options.errorCode ?? "VALIDATION_FAILED", "입력값을 확인해 주세요.");
  }
  return normalized;
}

export type WithdrawReason = "ACCIDENTAL_PUBLICATION" | "PRIVACY" | "NO_LONGER_WANTED" | "OTHER";

export function normalizeWithdrawReason(reasonCode: WithdrawReason, note: string | null | undefined): { readonly reasonCode: WithdrawReason; readonly reasonNote: string | null } {
  if (reasonCode === "OTHER") {
    if (note === null || note === undefined) throw new ApiFault(422, "WITHDRAW_REASON_NOTE_INVALID", "직접 입력한 사유를 확인해 주세요.");
    return { reasonCode, reasonNote: normalizePlainText(note, 500, { allowEmpty: false, errorCode: "WITHDRAW_REASON_NOTE_INVALID" }) };
  }
  if (note !== null && note !== undefined) throw new ApiFault(422, "WITHDRAW_REASON_NOTE_INVALID", "직접 입력한 사유를 확인해 주세요.");
  return { reasonCode, reasonNote: null };
}
