import { test, expect } from "../fixtures";
import { reset, urls, portalLogin, signIn } from "./helpers";

test.describe("Disconnect CRM", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("T10 Disconnect clears the connection and reconnecting works", async ({ page }) => {
    await portalLogin(page, "alice");
    await expect(page.getByRole("button", { name: "Disconnect CRM" })).toHaveCount(0);

    await page.getByRole("button", { name: "Connect your CRM" }).click();
    await signIn(page, "crm.user@example.test", "crm-pass-1");
    await page.getByRole("button", { name: "Allow" }).click();
    await expect(page).toHaveURL(new RegExp(`^${urls.portal}/`));
    await expect(page.getByRole("status")).toHaveText("Your CRM is connected");
    await expect(page.getByRole("heading", { name: "Clients (4)", exact: true })).toBeVisible();

    const deleted = page.waitForRequest((r) => r.method() === "DELETE" && r.url() === `${urls.api}/crm/connection`);
    await page.getByRole("button", { name: "Disconnect CRM" }).click();
    await deleted;
    await expect(page.getByRole("button", { name: "Connect your CRM" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Disconnect CRM" })).toHaveCount(0);
    await expect(page.getByRole("list", { name: "CRM clients" })).toHaveCount(0);
    await expect(page.getByText("Your CRM is connected")).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole("button", { name: "Connect your CRM" })).toBeVisible();
    await expect(page.getByRole("list", { name: "CRM clients" })).toHaveCount(0);

    await page.getByRole("button", { name: "Connect your CRM" }).click();
    await expect(page).toHaveURL(new RegExp(`^${urls.crm}/`));
    if (await page.getByRole("heading", { name: "CRM sign in" }).isVisible()) {
      await signIn(page, "crm.user@example.test", "crm-pass-1");
    }
    await page.getByRole("button", { name: "Allow" }).click();
    await expect(page).toHaveURL(new RegExp(`^${urls.portal}/`));
    await expect(page.getByRole("status")).toHaveText("Your CRM is connected");
    await expect(page.getByRole("list", { name: "CRM clients" }).getByRole("listitem")).toHaveCount(4);
    await expect(page.getByRole("button", { name: "Disconnect CRM" })).toBeVisible();
  });
});
