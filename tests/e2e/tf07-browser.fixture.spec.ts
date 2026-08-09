import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { tf07CriticalFlows, tf07Viewports, tf07ZoomLevels } from "./tf07.browser.config.mjs";

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`TF07_REQUIRED_ENVIRONMENT_MISSING:${name}`);
  return value.replace(/\/$/, "");
};

const api = () => required("TF07_API_ORIGIN");
const web = () => required("TF07_WEB_ORIGIN");

async function capture(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const directory = process.env.TF07_EVIDENCE_DIR;
  if (!directory) return;
  await page.screenshot({ path: `${directory}/${name}.png`, fullPage: true });
  await testInfo.attach(name, { path: `${directory}/${name}.png`, contentType: "image/png" });
}

async function activeDraft(page: Page, draftId: string) {
  const response = await page.request.get(`${api()}/api/v1/drafts/${draftId}`);
  expect(response.status()).toBe(200);
  const envelope = await response.json() as { readonly data: { readonly state: string; readonly revision: number; readonly document: unknown } };
  expect(envelope.data.state).toBe("ACTIVE");
  return envelope.data;
}

/**
 * Executable browser fixture for the approved UI contract.  It is deliberately
 * blocked until TF-09 adds the requested runner and the app/API owners expose
 * a composed, seedable HTTP fixture.  No selector here creates a new DTO,
 * permission, or geometry rule.
 */
test.describe("TF-07 F1-F5 browser/API fixtures", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.TF07_WEB_ORIGIN || !process.env.TF07_API_ORIGIN, "TF07_COMPOSED_WEB_AND_API_FIXTURE_REQUIRED");
    await page.goto(web());
  });

  test("F1 draft save, 409 recovery, publish, keyboard/focus and live status", async ({ page }, testInfo) => {
    const draftId = required("TF07_DRAFT_ID");
    const initial = await activeDraft(page, draftId);
    const saved = await page.request.put(`${api()}/api/v1/drafts/${draftId}`, {
      headers: { "idempotency-key": "tf07-f1-save" },
      data: { expectedRevision: initial.revision, document: initial.document },
    });
    expect(saved.status()).toBe(200);
    const savedEnvelope = await saved.json() as { readonly data: { readonly revision: number } };
    const conflict = await page.request.put(`${api()}/api/v1/drafts/${draftId}`, {
      headers: { "idempotency-key": "tf07-f1-conflict" },
      data: { expectedRevision: initial.revision, document: initial.document },
    });
    expect(conflict.status()).toBe(409);
    const conflictEnvelope = await conflict.json() as { readonly error: { readonly code: string; readonly details: { readonly currentRevision: number } } };
    expect(conflictEnvelope.error).toMatchObject({ code: "REVISION_CONFLICT", details: { currentRevision: savedEnvelope.data.revision } });
    const recovered = await page.request.put(`${api()}/api/v1/drafts/${draftId}`, {
      headers: { "idempotency-key": "tf07-f1-recovery" },
      data: { expectedRevision: conflictEnvelope.error.details.currentRevision, document: initial.document },
    });
    expect(recovered.status()).toBe(200);
    const recoveredEnvelope = await recovered.json() as { readonly data: { readonly revision: number } };
    const published = await page.request.post(`${api()}/api/v1/drafts/${draftId}/publish`, {
      headers: { "idempotency-key": "tf07-f1-publish" },
      data: { expectedRevision: recoveredEnvelope.data.revision, publicDisclosureAcknowledged: true },
    });
    expect(published.status()).toBe(201);

    await page.goto(`${web()}/drafts/${draftId}`);
    await page.getByRole("button", { name: /책상.*밀리미터/ }).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowDown");
    await page.getByRole("button", { name: "책상 삭제" }).click();
    await expect(page.getByRole("dialog", { name: "책상을 삭제할까요?" })).toBeVisible();
    await page.getByRole("button", { name: "삭제", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("삭제했습니다");
    await expect(page.locator(":focus")).not.toHaveJSProperty("tagName", "BODY");
    await page.getByRole("button", { name: "실행 취소" }).click();
    await expect(page.getByRole("status")).toContainText("삭제를 실행 취소했습니다");
    await capture(page, testInfo, "f1-keyboard-focus-live");
  });

  test("F1 touch activation announces deletion and undo outcomes", async ({ browser }, testInfo) => {
    const draftId = required("TF07_DRAFT_ID");
    const touchContext = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
    const touchPage = await touchContext.newPage();
    try {
      await touchPage.goto(`${web()}/drafts/${draftId}`);
      await touchPage.getByRole("button", { name: "책상 삭제" }).tap();
      await touchPage.getByRole("button", { name: "삭제", exact: true }).tap();
      await expect(touchPage.getByRole("status")).toContainText("삭제했습니다");
      await touchPage.getByRole("button", { name: "실행 취소" }).tap();
      await expect(touchPage.getByRole("status")).toContainText("삭제를 실행 취소했습니다");
      await capture(touchPage, testInfo, "f1-touch-390");
    } finally {
      await touchContext.close();
    }
  });

  test("F1 touch Undo restores the deleted furniture item", async ({ browser }, testInfo) => {
    test.fail(true, "TF07-MAJ-UNDO-01: composed Web shell announces Undo but does not restore the deleted furniture DOM item");
    const draftId = required("TF07_DRAFT_ID");
    const touchContext = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
    const touchPage = await touchContext.newPage();
    try {
      await touchPage.goto(`${web()}/drafts/${draftId}`);
      await touchPage.getByRole("button", { name: "책상 삭제" }).tap();
      await touchPage.getByRole("button", { name: "삭제", exact: true }).tap();
      await touchPage.getByRole("button", { name: "실행 취소" }).tap();
      await expect(touchPage.getByRole("button", { name: /책상.*밀리미터/ })).toBeVisible();
    } finally {
      await capture(touchPage, testInfo, "f1-touch-undo-expected-restore");
      await touchContext.close();
    }
  });

  test("F2 public Post/comment preserves its browser and API path", async ({ page }, testInfo) => {
    const postId = required("TF07_POST_ID");
    const comment = await page.request.post(`${api()}/api/v1/posts/${postId}/comments`, {
      headers: { "idempotency-key": "tf07-f2-comment" },
      data: { body: "브라우저 F2 댓글", publicDisclosureAcknowledged: true },
    });
    expect(comment.status()).toBe(201);
    await page.goto(`${web()}/posts/${postId}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await capture(page, testInfo, "f2-post-comment");
  });

  test("F3 derived proposal preserves the original and posts through the API", async ({ page }, testInfo) => {
    const postId = required("TF07_POST_ID");
    const proposalId = required("TF07_PROPOSAL_ID");
    const existing = await page.request.get(`${api()}/api/v1/posts/${postId}/proposals/${proposalId}`);
    expect(existing.status()).toBe(200);
    const existingEnvelope = await existing.json() as { readonly data: { readonly baseLayoutSnapshotId: string; readonly placements: unknown } };
    const proposal = await page.request.post(`${api()}/api/v1/posts/${postId}/proposals`, {
      headers: { "idempotency-key": "tf07-f3-proposal" },
      data: {
        baseLayoutSnapshotId: existingEnvelope.data.baseLayoutSnapshotId,
        description: "브라우저 F3 파생 제안",
        placements: existingEnvelope.data.placements,
        publicDisclosureAcknowledged: true,
        unchangedProposalAcknowledged: false,
      },
    });
    expect(proposal.status()).toBe(201);
    await page.goto(`${web()}/posts/${postId}`);
    await page.getByRole("button", { name: "배치안 제안" }).click();
    await expect(page).toHaveURL(new RegExp(`/posts/${postId}/proposals/new`));
    await expect(page.getByText("원본과 동일하게 유지됩니다")).toBeVisible();
    await capture(page, testInfo, "f3-proposal");
  });

  test("F4 comparison has keyboard tabs and its non-canvas text fallback", async ({ page }, testInfo) => {
    const postId = required("TF07_POST_ID");
    const proposalId = required("TF07_PROPOSAL_ID");
    await page.goto(`${web()}/posts/${postId}/proposals/${proposalId}/comparison`);
    const original = page.getByRole("tab", { name: "원본" });
    await original.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "제안" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("table")).toContainText("x (mm)");
    await expect(page.getByRole("table")).toContainText("회전");
    await capture(page, testInfo, "f4-comparison-text-fallback");
  });

  test("F5 feedback and safety controls retain focus and announce result", async ({ page }, testInfo) => {
    const postId = required("TF07_POST_ID");
    await page.goto(`${web()}/posts/${postId}`);
    await page.getByRole("button", { name: "반영 예정" }).click();
    await expect(page.getByRole("status")).toContainText(/반영 예정|상태/);
    await page.getByRole("button", { name: "신고" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.locator(":focus")).not.toHaveJSProperty("tagName", "BODY");
    await capture(page, testInfo, "f5-feedback-safety");
  });

  for (const viewport of tf07Viewports) {
    test(`reflow at ${viewport.width} CSS px has no document horizontal scroll`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(`${web()}/posts/${required("TF07_POST_ID")}/proposals/${required("TF07_PROPOSAL_ID")}/comparison`);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await capture(page, testInfo, `viewport-${viewport.width}`);
    });
  }

  for (const zoomLevel of tf07ZoomLevels) {
    test(`Chromium page-scale capture requested at ${zoomLevel}%`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 320, height: 844 });
      await page.goto(`${web()}/posts/${required("TF07_POST_ID")}/proposals/${required("TF07_PROPOSAL_ID")}/comparison`);
      const session = await page.context().newCDPSession(page);
      try {
        await session.send("Emulation.setPageScaleFactor", { pageScaleFactor: zoomLevel / 100 });
        const actualScale = await page.evaluate(() => window.visualViewport?.scale ?? 1);
        await capture(page, testInfo, `zoom-${zoomLevel}-chromium-page-scale-${actualScale * 100}`);
        test.skip(actualScale !== zoomLevel / 100, `TF07_CHROMIUM_PAGE_SCALE_CAPPED:${zoomLevel}:actual=${actualScale * 100}; browser-UI 400% capture remains manual evidence`);
        await expect(page.getByRole("table")).toContainText("x (mm)");
      } finally {
        await session.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
        await session.detach();
      }
    });
  }
});

// Imports make every F1-F5 fixture ID part of the compiled runner contract.
void tf07CriticalFlows;
