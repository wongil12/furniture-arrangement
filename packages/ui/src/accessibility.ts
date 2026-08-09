/** Small framework-free primitives shared by TF-06 renderers. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}

export function visuallyHidden(content: string): string {
  return `<span class="fa-visually-hidden">${escapeHtml(content)}</span>`;
}

export function liveRegion(message: string, priority: "polite" | "assertive" = "polite"): string {
  return `<p class="fa-live-region" role="status" aria-live="${priority}" aria-atomic="true">${escapeHtml(message)}</p>`;
}

export function accessibleButton(label: string, options: { readonly action?: string; readonly pressed?: boolean; readonly disabled?: boolean; readonly destructive?: boolean } = {}): string {
  const pressed = options.pressed === undefined ? "" : ` aria-pressed="${options.pressed}"`;
  const disabled = options.disabled ? " disabled" : "";
  const action = options.action === undefined ? "" : ` data-action="${escapeHtml(options.action)}"`;
  const tone = options.destructive ? " fa-button--destructive" : "";
  return `<button type="button" class="fa-button${tone}"${action}${pressed}${disabled}>${escapeHtml(label)}</button>`;
}

export const responsiveCss = `
.fa-visually-hidden { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
.fa-live-region { min-height:1.5em; }
.fa-button { min-block-size:44px; min-inline-size:44px; }
.fa-button--destructive { color:#8b1a1a; }
.fa-editor-grid { display:grid; gap:16px; grid-template-columns:minmax(0,1fr); }
.fa-canvas { min-block-size:clamp(280px,45vh,440px); touch-action:none; }
.fa-comparison { display:grid; gap:16px; grid-template-columns:repeat(2,minmax(0,1fr)); }
@media (min-width:768px) { .fa-editor-grid { grid-template-columns:minmax(424px,1fr) 300px; } }
@media (min-width:1024px) { .fa-editor-grid { grid-template-columns:240px minmax(424px,1fr) 280px; } }
@media (max-width:767px) { .fa-comparison { grid-template-columns:minmax(0,1fr); } }
@media (forced-colors:active) { .fa-button { border:1px solid ButtonText; } }
`;
