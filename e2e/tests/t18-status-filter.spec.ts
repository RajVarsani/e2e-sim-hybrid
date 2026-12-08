import { test, expect } from "../fixtures";
import { reset, urls, adminLogin } from "./helpers";

test.describe("Admin status filter", () => {
  test.beforeEach(async () => {
    await reset();
    const r = await fetch(`${urls.api}/test/seed`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        letters: [
          { title: "Draft A", body: "a", recipientEmail: "alice@example.test" },
          { title: "Delivered B", body: "b", recipientEmail: "alice@example.test", status: "delivered" },
          { title: "Fails C", body: "c", recipientEmail: "alice@example.test" },
        ],
      }),
    });
    expect(r.status).toBe(201);
  });

  test("T18 Status select filters rows, keeps applying while rows update, and shows an empty message", async ({ page }) => {
    await adminLogin(page, "/?forceFail=1");
    const status = page.getByLabel("Status");
    const rows = (t: string) => page.getByRole("row").filter({ hasText: t });
    await expect(status.getByRole("option")).toHaveText(["All", "draft", "rendering", "delivered", "failed"]);
    await expect(status).toHaveValue("");
    for (const t of ["Draft A", "Delivered B", "Fails C"]) await expect(rows(t)).toBeVisible();

    await rows("Fails C").getByRole("button", { name: "Send" }).click();
    await status.selectOption("rendering");
    await expect(rows("Fails C")).toBeVisible();
    await expect(rows("Draft A")).toHaveCount(0);
    await expect(rows("Delivered B")).toHaveCount(0);

    // the render ends in failed: the row leaves the filtered view without touching the select
    await expect(rows("Fails C")).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByText("No letters with this status.")).toBeVisible();
    await expect(page.getByText("Nothing here yet. Compose your first letter above.")).toHaveCount(0);

    await status.selectOption("failed");
    await expect(rows("Fails C")).toBeVisible();
    await expect(rows("Draft A")).toHaveCount(0);
    await expect(page.getByText("No letters with this status.")).toHaveCount(0);

    await status.selectOption("draft");
    await expect(rows("Draft A")).toBeVisible();
    await expect(rows("Fails C")).toHaveCount(0);

    await status.selectOption("delivered");
    await expect(rows("Delivered B")).toBeVisible();
    await expect(rows("Draft A")).toHaveCount(0);

    await status.selectOption("All");
    for (const t of ["Draft A", "Delivered B", "Fails C"]) await expect(rows(t)).toBeVisible();
  });
});
