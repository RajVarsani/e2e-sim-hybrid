import { test, expect } from "../fixtures";
import { reset, adminLogin, createLetter, urls } from "./helpers";

test.use({ expectedErrors: ["Title is required", "Body is required"] });

test.describe("Whitespace-only fields", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("T16 Admin shows API error for blank title, keeps values, clears on success", async ({ page }) => {
    await adminLogin(page);
    const form = page.getByRole("form", { name: "Compose letter" });
    await createLetter(page, "   ", "Some body", "Alice");
    await expect(form.getByRole("alert")).toHaveText("Title is required");
    await expect(form.getByLabel("Title")).toHaveValue("   ");
    await expect(form.getByLabel("Body")).toHaveValue("Some body");
    await expect(page.getByText("Nothing here yet. Compose your first letter above.")).toBeVisible();

    await form.getByLabel("Title").fill("  Padded title  ");
    await form.getByLabel("Body").fill("   ");
    await form.getByRole("button", { name: "Save draft" }).click();
    await expect(form.getByRole("alert")).toHaveText("Body is required");

    await form.getByLabel("Body").fill("  Real body  ");
    await form.getByRole("button", { name: "Save draft" }).click();
    await expect(form.getByRole("alert")).toHaveCount(0);
    await expect(page.getByRole("row").filter({ hasText: "Padded title" }).getByRole("cell", { name: "Padded title", exact: true })).toBeVisible();
  });

  test("T16 Edit with blank title is rejected, API trims and validates PUT", async ({ page }) => {
    await adminLogin(page);
    await createLetter(page, "Keep me", "Keep body", "Alice");
    const row = page.getByRole("row").filter({ hasText: "Keep me" });
    await row.getByRole("button", { name: "Edit" }).click();
    const edit = page.getByRole("form", { name: "Edit letter" });
    await edit.getByLabel("Title").fill("  ");
    await edit.getByRole("button", { name: "Save changes" }).click();
    await expect(edit.getByRole("alert")).toHaveText("Title is required");
    await expect(edit.getByLabel("Body")).toHaveValue("Keep body");

    const token = await page.evaluate(() => localStorage.getItem("token"));
    const h = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    const [{ id }] = (await (await fetch(`${urls.api}/letters`, { headers: h })).json()) as { id: number }[];
    const badBody = await fetch(`${urls.api}/letters/${id}`, { method: "PUT", headers: h, body: JSON.stringify({ body: "   " }) });
    expect(badBody.status).toBe(400);
    expect(await badBody.json()).toEqual({ error: "Body is required" });
    const ok = await fetch(`${urls.api}/letters/${id}`, { method: "PUT", headers: h, body: JSON.stringify({ title: "  Trimmed  ", body: " b " }) });
    expect(await ok.json()).toMatchObject({ title: "Trimmed", body: "b" });
    const post = await fetch(`${urls.api}/letters`, { method: "POST", headers: h, body: JSON.stringify({ title: "x", body: " ", recipientId: 2 }) });
    expect(post.status).toBe(400);
    expect(await post.json()).toEqual({ error: "Body is required" });
  });
});
