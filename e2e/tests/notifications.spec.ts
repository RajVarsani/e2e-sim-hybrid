import { test, expect } from "../fixtures";
import { reset, portalLogin, urls } from "./helpers";

test.describe("Portal notifications", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("T05 Unread ready letters are counted and badged until opened", async ({ page }) => {
    const seed = await fetch(`${urls.api}/test/seed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        letters: [
          { title: "First notice", body: "Body one", recipientEmail: "alice@example.test", status: "ready" },
          { title: "Second notice", body: "Body two", recipientEmail: "alice@example.test", status: "ready" },
          { title: "Still a draft", body: "Body three", recipientEmail: "alice@example.test", status: "draft" },
        ],
      }),
    });
    expect(seed.status).toBe(201);

    await portalLogin(page, "alice");
    await expect(page.getByText("Notifications (2)")).toBeVisible();
    const first = page.getByRole("row").filter({ hasText: "First notice" });
    const second = page.getByRole("row").filter({ hasText: "Second notice" });
    const draft = page.getByRole("row").filter({ hasText: "Still a draft" });
    await expect(first.getByText("New", { exact: true })).toBeVisible();
    await expect(second.getByText("New", { exact: true })).toBeVisible();
    await expect(draft.getByText("New", { exact: true })).toHaveCount(0);

    await page.getByRole("link", { name: "First notice" }).click();
    await expect(page.getByRole("article", { name: "Letter content" })).toHaveText("Body one");
    await expect(page.getByText("Notifications (1)")).toBeVisible();
    await page.getByRole("link", { name: "Back to inbox" }).click();

    await expect(page.getByText("Notifications (1)")).toBeVisible();
    await expect(first.getByText("New", { exact: true })).toHaveCount(0);
    await expect(second.getByText("New", { exact: true })).toBeVisible();
  });

  test("T05 Inbox items expose read flag via API", async ({ page }) => {
    await fetch(`${urls.api}/test/seed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ letters: [{ title: "API notice", body: "b", recipientEmail: "alice@example.test", status: "ready" }] }),
    });
    await portalLogin(page, "alice");
    const token = await page.evaluate(() => localStorage.getItem("token"));
    const h = { Authorization: `Bearer ${token}` };
    const before = (await (await fetch(`${urls.api}/inbox`, { headers: h })).json()) as { id: number; read: boolean }[];
    expect(before.map((l) => l.read)).toEqual([false]);
    const opened = (await (await fetch(`${urls.api}/inbox/${before[0].id}`, { headers: h })).json()) as { read: boolean };
    expect(opened.read).toBe(true);
    const after = (await (await fetch(`${urls.api}/inbox`, { headers: h })).json()) as { read: boolean }[];
    expect(after.map((l) => l.read)).toEqual([true]);
  });
});
