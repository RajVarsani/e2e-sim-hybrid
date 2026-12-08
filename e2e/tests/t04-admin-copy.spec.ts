import { test, expect } from "../fixtures";
import { reset, adminLogin, createLetter } from "./helpers";

test.describe("Admin copy", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("T04 Letter Studio naming, empty state and compose form", async ({ page }) => {
    await adminLogin(page);
    await expect(page).toHaveTitle("Letter Studio");
    await expect(page.getByRole("heading", { name: "Compose letter" })).toBeVisible();
    await expect(page.getByRole("form", { name: "Compose letter" })).toBeVisible();
    await expect(page.getByText("Nothing here yet. Compose your first letter above.")).toBeVisible();

    await createLetter(page, "Copy check", "Body", "Alice");
    const row = page.getByRole("row").filter({ hasText: "Copy check" });
    await expect(row).toBeVisible();
    await expect(page.getByText("Nothing here yet. Compose your first letter above.")).toHaveCount(0);
    await expect(row.getByRole("button", { name: "Send" })).toBeVisible();
  });
});
