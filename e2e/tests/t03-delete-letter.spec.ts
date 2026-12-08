import { test, expect } from "../fixtures";
import { reset, adminLogin, portalLogin, createLetter, newSession, urls } from "./helpers";

test.describe("Delete letter", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("T03 Keep restores actions, Confirm removes the letter everywhere", async ({ page, browser }) => {
    const title = "Doomed letter";
    await adminLogin(page);
    await createLetter(page, title, "Body to delete", "Alice");
    const row = page.getByRole("row").filter({ hasText: title });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Publish" }).click();
    await expect(row.getByRole("cell", { name: "delivered" })).toBeVisible();

    const alice = await newSession(browser);
    try {
      await portalLogin(alice.page, "alice");
      await alice.page.getByRole("link", { name: title }).click();
      await expect(alice.page).toHaveURL(/\/letters\/[^/]+$/);
      const letterUrl = alice.page.url();
      await alice.page.goto(urls.portal);

      await row.getByRole("button", { name: "Delete", exact: true }).click();
      await expect(row.getByText("Delete this letter?")).toBeVisible();
      await expect(row.getByRole("button", { name: "Duplicate" })).toHaveCount(0);
      await row.getByRole("button", { name: "Keep", exact: true }).click();
      await expect(row.getByText("Delete this letter?")).toHaveCount(0);
      await expect(row.getByRole("button", { name: "Duplicate" })).toBeVisible();
      await expect(row.getByRole("button", { name: "Delete", exact: true })).toBeVisible();

      await row.getByRole("button", { name: "Delete", exact: true }).click();
      await row.getByRole("button", { name: "Confirm delete", exact: true }).click();
      await expect(page.getByRole("row").filter({ hasText: title })).toHaveCount(0);

      await expect(alice.page.getByText(title)).toHaveCount(0);
      await alice.page.goto(letterUrl);
      await expect(alice.page.getByText("Letter not found")).toBeVisible();
    } finally {
      await alice.context.close();
    }
  });
});
