import { accessibleButton, escapeHtml, liveRegion } from "../../../../../packages/ui/src/accessibility.js";

export type ReceptionStatus = "OPEN" | "ACKNOWLEDGED" | "PLANNED" | "DECLINED";
export interface FeedbackPresentation { readonly receptionStatus: ReceptionStatus; readonly statusChangedAt: string; readonly statusRevision: number }

const receptionText: Readonly<Record<ReceptionStatus, { readonly label: string; readonly description: string }>> = Object.freeze({
  OPEN: { label: "확인 전", description: "작성자가 아직 상태를 기록하지 않음" },
  ACKNOWLEDGED: { label: "확인함", description: "읽었다는 수신 기록" },
  PLANNED: { label: "반영 예정", description: "반영 의향이며 자동 적용이나 완료를 뜻하지 않음" },
  DECLINED: { label: "이번에는 미반영", description: "이번 상담에서 반영하지 않음" },
});

export function feedbackBadge(feedback: FeedbackPresentation): string {
  const value = receptionText[feedback.receptionStatus];
  return `<span class="fa-feedback fa-feedback--${feedback.receptionStatus.toLowerCase()}" aria-label="${escapeHtml(value.label)}: ${escapeHtml(value.description)}">${escapeHtml(value.label)}</span>`;
}

export function renderFeedbackControls(feedback: FeedbackPresentation, canChange: boolean): string {
  if (!canChange) return feedbackBadge(feedback);
  const options = (Object.keys(receptionText) as ReceptionStatus[]).map((status) => accessibleButton(receptionText[status].label, { action: `feedback:${status}`, pressed: feedback.receptionStatus === status })).join("");
  return `<fieldset aria-label="피드백 수신 상태">${options}</fieldset>`;
}

export interface PublicPostModel {
  readonly title: string;
  readonly authorDisplayName: string;
  readonly description: string;
  readonly feedbackCounts: Readonly<Record<ReceptionStatus, number>>;
}

export function renderPublicPost(model: PublicPostModel, isOwner: boolean): string {
  const counts = (Object.keys(receptionText) as ReceptionStatus[]).map((status) => `<li>${escapeHtml(receptionText[status].label)} ${model.feedbackCounts[status]}</li>`).join("");
  return `<article aria-labelledby="post-title"><header><h1 id="post-title">${escapeHtml(model.title)}</h1><p>${escapeHtml(model.authorDisplayName)}</p></header><p>${escapeHtml(model.description)}</p><section aria-label="피드백 현황"><ul>${counts}</ul></section>${accessibleButton("배치안 제안", { action: "proposal:new" })}${isOwner ? accessibleButton("공개 중단", { action: "withdraw:post", destructive: true }) : accessibleButton("신고", { action: "report:post" })}${liveRegion("")}</article>`;
}

export interface ComparisonPlacement { readonly xMm: number; readonly yMm: number; readonly rotation: number }
export interface ComparisonRow {
  readonly furnitureId: string;
  readonly name: string;
  readonly changed: boolean;
  readonly changeLabel: string;
  readonly original: ComparisonPlacement;
  readonly proposal: ComparisonPlacement;
}
export type ComparisonTab = "original" | "proposal";

function renderComparisonPanel(tab: ComparisonTab, active: ComparisonTab): string {
  const label = tab === "original" ? "원본" : "제안";
  return `<section id="comparison-${tab}-panel" role="tabpanel" aria-labelledby="comparison-${tab}-tab"${active === tab ? "" : " hidden"} tabindex="0"><h2>${label} 배치</h2><p>${label} Canvas는 같은 camera를 공유합니다. 좌표와 회전은 아래 변경 표에서 Canvas 없이도 확인할 수 있습니다.</p></section>`;
}

function renderCoordinateCell(placement: ComparisonPlacement): string {
  return `<td>${placement.xMm} mm</td><td>${placement.yMm} mm</td><td>${placement.rotation}°</td>`;
}

export function renderComparison(rows: readonly ComparisonRow[], active: ComparisonTab = "original"): string {
  const rowMarkup = rows.map((row) => `<tr data-furniture-id="${escapeHtml(row.furnitureId)}"><th scope="row">${escapeHtml(row.name)}</th><td>${escapeHtml(row.changed ? row.changeLabel : "변경 없음")}</td>${renderCoordinateCell(row.original)}${renderCoordinateCell(row.proposal)}<td>${accessibleButton(`${row.name} 가구 보기`, { action: `comparison:highlight:${row.furnitureId}` })}</td></tr>`).join("");
  const tab = (value: ComparisonTab, label: string) => `<button type="button" id="comparison-${value}-tab" role="tab" aria-selected="${active === value}" aria-controls="comparison-${value}-panel" tabindex="${active === value ? "0" : "-1"}" data-comparison-tab="${value}">${label}</button>`;
  return `<section aria-labelledby="comparison-title"><h1 id="comparison-title">원본과 제안 비교</h1><div role="tablist" aria-label="비교 배치">${tab("original", "원본")}${tab("proposal", "제안")}</div><div class="fa-comparison" data-shared-camera="true">${renderComparisonPanel("original", active)}${renderComparisonPanel("proposal", active)}</div><table><caption>가구 변경 목록. 위치 단위는 밀리미터(mm)입니다.</caption><thead><tr><th rowspan="2">가구</th><th rowspan="2">변경 상태</th><th colspan="3" scope="colgroup">원본</th><th colspan="3" scope="colgroup">제안</th><th rowspan="2">Canvas 강조</th></tr><tr><th scope="col">x (mm)</th><th scope="col">y (mm)</th><th scope="col">회전</th><th scope="col">x (mm)</th><th scope="col">y (mm)</th><th scope="col">회전</th></tr></thead><tbody>${rowMarkup}</tbody></table></section>`;
}

export interface ComparisonTabsControllerOptions { readonly onHighlight?: (furnitureId: string) => void }

/** Delegated tab activation keeps the compact original/proposal view keyboard-operable. */
export class ComparisonTabsController {
  private active: ComparisonTab;

  public constructor(private readonly root: HTMLElement, private readonly rows: readonly ComparisonRow[], initial: ComparisonTab = "original", private readonly options: ComparisonTabsControllerOptions = {}) {
    this.active = initial;
    root.addEventListener("click", this.onClick);
    root.addEventListener("keydown", this.onKeyDown);
    this.refresh();
  }

  public destroy(): void {
    this.root.removeEventListener("click", this.onClick);
    this.root.removeEventListener("keydown", this.onKeyDown);
  }

  private refresh(): void { this.root.innerHTML = renderComparison(this.rows, this.active); }

  private activate(tab: ComparisonTab, focus = false): void {
    this.active = tab;
    this.refresh();
    if (focus) this.root.querySelector<HTMLElement>(`[data-comparison-tab="${tab}"]`)?.focus();
  }

  private readonly onClick = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-comparison-tab], [data-action]") : null;
    const tab = target?.dataset.comparisonTab;
    if (tab === "original" || tab === "proposal") { this.activate(tab); return; }
    const action = target?.dataset.action;
    if (action?.startsWith("comparison:highlight:")) this.options.onHighlight?.(action.slice("comparison:highlight:".length));
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[role=tab][data-comparison-tab]") : null;
    if (!target) return;
    const next = event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === "End" ? "proposal" : event.key === "ArrowLeft" || event.key === "ArrowUp" || event.key === "Home" ? "original" : null;
    if (next) { event.preventDefault(); this.activate(next, true); }
  };
}

export function mountComparisonTabs(root: HTMLElement, rows: readonly ComparisonRow[], initial: ComparisonTab = "original", options: ComparisonTabsControllerOptions = {}): ComparisonTabsController {
  return new ComparisonTabsController(root, rows, initial, options);
}

export function feedbackStatusText(status: ReceptionStatus): string {
  return receptionText[status].label;
}
