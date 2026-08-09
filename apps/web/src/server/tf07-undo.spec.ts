import { expect, test } from "@playwright/test";

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`TF07_REQUIRED_ENVIRONMENT_MISSING:${name}`);
  return value.replace(/\/$/, "");
};

const editorUrl = (): string => `${required("TF07_WEB_ORIGIN")}/drafts/${required("TF07_DRAFT_ID")}`;

test.describe("TF-07 Undo restoration", () => {
  test("keyboard delete and Undo restore the same operable furniture item", async ({ page }) => {
    await page.goto(editorUrl());
    const deletedItem = page.getByRole("button", { name: /책상.*밀리미터/ });
    await deletedItem.focus();
    await page.getByRole("button", { name: "책상 삭제" }).press("Enter");
    await expect(page.getByRole("dialog", { name: "책상을 삭제할까요?" })).toBeVisible();
    await page.getByRole("button", { name: "삭제", exact: true }).press("Enter");
    await expect(deletedItem).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveText("책상을 삭제했습니다");
    await page.getByRole("button", { name: "실행 취소" }).press("Enter");
    await expect(deletedItem).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("삭제를 실행 취소했습니다");
    await expect(deletedItem).toBeFocused();
  });

  test("touch delete and Undo restore the deleted furniture item", async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      await page.goto(editorUrl());
      const deletedItem = page.getByRole("button", { name: /책상.*밀리미터/ });
      await page.getByRole("button", { name: "책상 삭제" }).tap();
      await page.getByRole("button", { name: "삭제", exact: true }).tap();
      await expect(deletedItem).toHaveCount(0);
      await page.getByRole("button", { name: "실행 취소" }).tap();
      await expect(deletedItem).toBeVisible();
      await expect(page.getByRole("status")).toHaveText("삭제를 실행 취소했습니다");
    } finally {
      await context.close();
    }
  });
});
