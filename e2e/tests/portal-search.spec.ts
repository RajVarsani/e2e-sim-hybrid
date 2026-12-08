import { test, expect } from "../fixtures";
import { reset, portalLogin, urls } from "./helpers";

test.describe("Portal inbox search", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("T06 Search filters the inbox by title as you type, shows a no-match message, clears", async ({ page }) => {
    const letters = ["Quarterly Statement", "Welcome Pack", "quarterly reminder"].map((title) => ({
      title, body: "Body text", recipientEmail: "alice@example.test", status: "delivered",
    }));
    const r = await fetch(`${urls.api}/test/seed`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ letters }) });
    expect(r.status).toBe(201);

    await portalLogin(page, "alice");
    const rows = page.getByRole("row");
    const search = page.getByLabel("Search letters");
    await expect(page.getByRole("cell", { name: "Welcome Pack" })).toBeVisible();

    await search.pressSequentially("QUARTERLY");
    await expect(page.getByRole("link", { name: "Quarterly Statement" })).toBeVisible();
    await expect(page.getByRole("link", { name: "quarterly reminder" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Welcome Pack" })).toHaveCount(0);
    await expect(rows).toHaveCount(3);

    await search.fill("zzz");
    await expect(page.getByText("No letters match your search.")).toBeVisible();
    await expect(page.getByText("You have no letters yet.")).toHaveCount(0);

    await search.fill("");
    await expect(page.getByText("No letters match your search.")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Welcome Pack" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Quarterly Statement" })).toBeVisible();
    await expect(rows).toHaveCount(4);
  });
});
