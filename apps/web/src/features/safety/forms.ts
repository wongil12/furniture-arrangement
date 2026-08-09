/** Published TF-04 command values. Labels are deliberately kept at the UI edge. */
export type WithdrawReason = "ACCIDENTAL_PUBLICATION" | "PRIVACY" | "NO_LONGER_WANTED" | "OTHER";
export type ReportReason = "PERSONAL_INFORMATION" | "HARASSMENT" | "SPAM" | "UNSAFE_CONTENT" | "COPYRIGHT" | "OTHER";

export const withdrawalReasonChoices: readonly Readonly<{ readonly value: WithdrawReason; readonly label: string }>[] = Object.freeze([
  Object.freeze({ value: "ACCIDENTAL_PUBLICATION", label: "실수로 공개" }),
  Object.freeze({ value: "PRIVACY", label: "개인정보 포함" }),
  Object.freeze({ value: "NO_LONGER_WANTED", label: "더 이상 공개하지 않음" }),
  Object.freeze({ value: "OTHER", label: "기타" }),
]);

export const reportReasonChoices: readonly Readonly<{ readonly value: ReportReason; readonly label: string }>[] = Object.freeze([
  Object.freeze({ value: "PERSONAL_INFORMATION", label: "개인정보" }),
  Object.freeze({ value: "HARASSMENT", label: "괴롭힘" }),
  Object.freeze({ value: "SPAM", label: "스팸" }),
  Object.freeze({ value: "UNSAFE_CONTENT", label: "위험한 내용" }),
  Object.freeze({ value: "COPYRIGHT", label: "저작권" }),
  Object.freeze({ value: "OTHER", label: "기타" }),
]);

export interface SafetyFormResult { readonly valid: boolean; readonly errors: readonly string[]; readonly normalizedNote?: string; readonly normalizedDetails?: string }

function codePoints(value: string): number { return Array.from(value).length; }
function plainText(value: string): boolean { return !/<[^>]*>/u.test(value); }

export function validateWithdrawal(reason: WithdrawReason, note: string): SafetyFormResult {
  const normalizedNote = note.trim();
  const errors: string[] = [];
  if (reason === "OTHER" && (codePoints(normalizedNote) < 1 || codePoints(normalizedNote) > 500 || !plainText(normalizedNote))) errors.push("기타 사유는 1~500자의 일반 텍스트로 입력해 주세요.");
  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors), ...(reason === "OTHER" ? { normalizedNote } : {}) });
}

export function validateReport(reason: ReportReason, details: string): SafetyFormResult {
  const normalizedDetails = details.trim();
  const errors: string[] = [];
  if (codePoints(normalizedDetails) > 500 || !plainText(normalizedDetails)) errors.push("상세 내용은 500자 이하의 일반 텍스트여야 합니다.");
  if (reason === "OTHER" && normalizedDetails.length === 0) errors.push("기타 신고 사유에는 상세 내용을 입력해 주세요.");
  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors), ...(normalizedDetails ? { normalizedDetails } : {}) });
}

export function withdrawalPayload(reason: WithdrawReason, note: string): { readonly reasonCode: WithdrawReason; readonly note?: string } {
  const checked = validateWithdrawal(reason, note);
  if (!checked.valid) throw new TypeError(checked.errors[0]);
  return Object.freeze(reason === "OTHER" ? { reasonCode: reason, note: checked.normalizedNote! } : { reasonCode: reason });
}
