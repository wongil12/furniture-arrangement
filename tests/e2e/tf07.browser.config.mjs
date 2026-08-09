/**
 * TF-07's dependency-free browser-test contract.  The Playwright spec consumes
 * this after the single-writer dependency request is accepted; keeping it as
 * data lets Node validate the evidence matrix before that checkpoint.
 */
export const tf07Viewports = Object.freeze([
  Object.freeze({ name: "compact-320", width: 320, height: 844 }),
  Object.freeze({ name: "medium-768", width: 768, height: 1024 }),
  Object.freeze({ name: "wide-1024", width: 1024, height: 900 }),
  Object.freeze({ name: "wide-1440", width: 1440, height: 1000 }),
]);

export const tf07ZoomLevels = Object.freeze([200, 400]);

export const tf07CriticalFlows = Object.freeze([
  Object.freeze({ id: "F1", route: "/drafts/{draftId}", api: ["POST /api/v1/drafts", "PUT /api/v1/drafts/{draftId}", "POST /api/v1/drafts/{draftId}/publish"], checks: ["keyboard", "focus-fallback", "touch", "live-region"] }),
  Object.freeze({ id: "F2", route: "/posts/{postId}", api: ["GET /api/v1/posts/{postId}", "POST /api/v1/posts/{postId}/comments"], checks: ["keyboard", "live-region"] }),
  Object.freeze({ id: "F3", route: "/posts/{postId}/proposals/new", api: ["POST /api/v1/posts/{postId}/proposals"], checks: ["keyboard", "touch", "live-region"] }),
  Object.freeze({ id: "F4", route: "/posts/{postId}/proposals/{proposalId}/comparison", api: ["GET /api/v1/posts/{postId}/proposals/{proposalId}/comparison"], checks: ["keyboard", "comparison-text-fallback"] }),
  Object.freeze({ id: "F5", route: "/posts/{postId}", api: ["PUT /api/v1/feedback/{feedbackId}", "POST /api/v1/reports", "POST /api/v1/posts/{postId}/withdraw"], checks: ["keyboard", "focus", "live-region"] }),
]);

export function validateTf07FixtureContract() {
  if (tf07CriticalFlows.length !== 5 || new Set(tf07CriticalFlows.map((flow) => flow.id)).size !== 5) throw new Error("TF07_FLOW_SET_INVALID");
  if (JSON.stringify(tf07Viewports.map((viewport) => viewport.width)) !== JSON.stringify([320, 768, 1024, 1440])) throw new Error("TF07_VIEWPORT_MATRIX_INVALID");
  if (JSON.stringify(tf07ZoomLevels) !== JSON.stringify([200, 400])) throw new Error("TF07_ZOOM_MATRIX_INVALID");
  if (!tf07CriticalFlows.some((flow) => flow.checks.includes("touch")) || !tf07CriticalFlows.some((flow) => flow.checks.includes("live-region")) || !tf07CriticalFlows.some((flow) => flow.checks.includes("comparison-text-fallback"))) throw new Error("TF07_A11Y_COVERAGE_INVALID");
  return Object.freeze({ flows: tf07CriticalFlows.length, viewports: tf07Viewports.length, zoomLevels: tf07ZoomLevels.length });
}
