// spec: specs/letters.plan.md
// seed: seed.spec.ts

import { test, expect } from "../fixtures";
import { reset, adminLogin, portalLogin, createLetter, newSession, urls } from "./helpers";

test.describe("Letters", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("S4 Published letter is read-only; Duplicate makes an editable draft Alice receives", async ({ page, browser }) => {
    const title = "Welcome for Alice";
    const oldBody = "Hello Alice, welcome aboard.";
    const newBody = "Updated body text";

    // 1. In admin, sign in, create letter 'Welcome for Alice' for Alice, publish and wait for delivered.
    await adminLogin(page);
    await createLetter(page, title, oldBody, "Alice");
    const row = page.getByRole("row").filter({ hasText: title }).filter({ hasNotText: "Copy of" });
    await expect(row).toBeVisible();
    await expect(row.getByRole("button", { name: "Edit" })).toBeVisible();
    await row.getByRole("button", { name: "Publish" }).click();
    await expect(row.getByRole("cell", { name: "delivered" })).toBeVisible({ timeout: 15_000 });

    // 2. The published letter has no Edit button, and the API refuses to edit it.
    await expect(row.getByRole("button", { name: "Edit" })).toHaveCount(0);
    await expect(row.getByRole("button", { name: "Duplicate" })).toBeVisible();
    const token = await page.evaluate(() => localStorage.getItem("token"));
    const h = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    const [{ id }] = ((await (await fetch(`${urls.api}/letters`, { headers: h })).json()) as { id: number }[]).slice(-1);
    const put = await fetch(`${urls.api}/letters/${id}`, { method: "PUT", headers: h, body: JSON.stringify({ body: newBody }) });
    expect(put.status).toBe(409);
    expect(await put.json()).toEqual({ error: "Published letters cannot be edited" });

    // 3. Duplicate creates a draft copy with the same body and recipient.
    await row.getByRole("button", { name: "Duplicate" }).click();
    const copy = page.getByRole("row").filter({ hasText: `Copy of ${title}` });
    await expect(copy).toBeVisible();
    await expect(copy.getByRole("cell", { name: "draft" })).toBeVisible();
    await expect(copy.getByRole("cell", { name: "Alice Portal" })).toBeVisible();

    // 4. The copy can be edited and sent.
    await copy.getByRole("button", { name: "Edit" }).click();
    const editForm = page.getByRole("form", { name: "Edit letter" });
    await expect(editForm.getByLabel("Body")).toHaveValue(oldBody);
    await editForm.getByLabel("Body").fill(newBody);
    await editForm.getByRole("button", { name: "Save changes" }).click();
    await copy.getByRole("button", { name: "Publish" }).click();
    await expect(copy.getByRole("cell", { name: "delivered" })).toBeVisible({ timeout: 15_000 });

    // 5. Alice sees the copy with the new body, and the original keeps its old body.
    const alice = await newSession(browser);
    try {
      await portalLogin(alice.page, "alice");
      await alice.page.getByRole("link", { name: `Copy of ${title}` }).click();
      const content = alice.page.getByRole("article", { name: "Letter content" });
      await expect(content).toHaveText(newBody);
      await alice.page.getByRole("link", { name: "Back to inbox" }).click();
      await alice.page.getByRole("link", { name: title, exact: true }).click();
      await expect(content).toHaveText(oldBody);
      await expect(alice.page.getByText(newBody)).toHaveCount(0);
    } finally {
      await alice.context.close();
    }
  });
});
