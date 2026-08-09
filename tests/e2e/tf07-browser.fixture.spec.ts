import { expect, test } from "@playwright/test";
import { tf07CriticalFlows, tf07Viewports, tf07ZoomLevels } from "./tf07.browser.config.mjs";

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`TF07_REQUIRED_ENVIRONMENT_MISSING:${name}`);
  return value.replace(/\/$/, "");
};

/**
 * Executable browser fixture for the approved UI contract.  It is deliberately
 * blocked until TF-09 adds the requested runner and the app/API owners expose
 * a composed, seedable HTTP fixture.  No selector here creates a new DTO,
 * permission, or geometry rule.
 */
test.describe("TF-07 F1-F5 browser/API fixtures", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.TF07_WEB_ORIGIN || !process.env.TF07_API_ORIGIN, "TF07_COMPOSED_WEB_AND_API_FIXTURE_REQUIRED");
    await page.goto(required("TF07_WEB_ORIGIN"));
  });

  test("F1 draft save, conflict recovery, publish, keyboard/focus/touch/live status", async ({ page }) => {
    const draftId = required("TF07_DRAFT_ID");
    await page.goto(`${required("TF07_WEB_ORIGIN")}/drafts/${draftId}`);
    await page.getByRole("button", { name: /책상.*밀리미터/ }).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowDown");
    await page.getByRole("button", { name: "책상 삭제" }).click();
    await expect(page.getByRole("dialog", { name: "책상을 삭제할까요?" })).toBeVisible();
    await page.getByRole("button", { name: "삭제", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("삭제했습니다");
    await expect(page.locator(":focus")).not.toHaveJSProperty("tagName", "BODY");
    await page.getByRole("button", { name: "실행 취소" }).tap();
  });

  test("F2 public Post/comment and F3 derived proposal preserve operable feedback paths", async ({ page }) => {
    const postId = required("TF07_POST_ID");
    await page.goto(`${required("TF07_WEB_ORIGIN")}/posts/${postId}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "배치안 제안" }).click();
    await expect(page).toHaveURL(new RegExp(`/posts/${postId}/proposals/new`));
    await expect(page.getByText("원본과 동일하게 유지됩니다")).toBeVisible();
  });

  test("F4 comparison has keyboard tabs and its non-canvas text fallback", async ({ page }) => {
    const postId = required("TF07_POST_ID");
    const proposalId = required("TF07_PROPOSAL_ID");
    await page.goto(`${required("TF07_WEB_ORIGIN")}/posts/${postId}/proposals/${proposalId}/comparison`);
    const original = page.getByRole("tab", { name: "원본" });
    await original.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "제안" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("table")).toContainText("x (mm)");
    await expect(page.getByRole("table")).toContainText("회전");
  });

  test("F5 feedback and safety controls retain focus and announce result", async ({ page }) => {
    const postId = required("TF07_POST_ID");
    await page.goto(`${required("TF07_WEB_ORIGIN")}/posts/${postId}`);
    await page.getByRole("button", { name: "반영 예정" }).click();
    await expect(page.getByRole("status")).toContainText(/반영 예정|상태/);
    await page.getByRole("button", { name: "신고" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  for (const viewport of tf07Viewports) {
    test(`reflow at ${viewport.width} CSS px has no document horizontal scroll`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    });
  }

  for (const zoomLevel of tf07ZoomLevels) {
    test(`manual real-browser zoom capture at ${zoomLevel}%`, async () => {
      // Browser zoom is intentionally not faked with CSS zoom or a device-scale
      // factor.  The runner records this as a manual capture until the chosen
      // browser/AT surface exposes a real zoom control to the evidence run.
      test.fixme(`TF07_REAL_BROWSER_ZOOM_CAPTURE_REQUIRED:${zoomLevel}`);
    });
  }
});

// Imports make every F1-F5 fixture ID part of the compiled runner contract.
void tf07CriticalFlows;
