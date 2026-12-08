import { test, expect } from "../fixtures";
import { reset, adminLogin, createLetter } from "./helpers";

test.describe("Bulk publish", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("publish selected letters at once", async ({ page }) => {
    await adminLogin(page);
    const row = (t: string) => page.locator("tr").filter({ hasText: t });
    await createLetter(page, "Bulk one", "Body one", "Alice");
    await expect(row("Bulk one")).toBeVisible();
    await createLetter(page, "Bulk two", "Body two", "Bob");
    await expect(row("Bulk two")).toBeVisible();
    await createLetter(page, "Bulk three", "Body three", "Alice");
    await expect(row("Bulk three")).toContainText("draft");

    const publishSelected = page.getByRole("button", { name: "Publish selected" });
    await expect(publishSelected).toBeDisabled();

    await page.getByLabel("Select Bulk one").check();
    await expect(publishSelected).toBeEnabled();
    await page.getByLabel("Select Bulk two").check();
    await page.getByLabel("Select Bulk three").check();
    await page.getByLabel("Select Bulk three").uncheck();
    await publishSelected.click();

    await expect(page.getByText("Published 2 letters")).toBeVisible();
    await expect(publishSelected).toBeDisabled();
    await expect(row("Bulk one")).toContainText("delivered", { timeout: 15_000 });
    await expect(row("Bulk two")).toContainText("delivered", { timeout: 15_000 });
    await expect(row("Bulk three")).toContainText("draft");
    await expect(page.getByLabel("Select Bulk one")).toHaveCount(0);
    await expect(page.getByLabel("Select Bulk three")).not.toBeChecked();
  });
});
