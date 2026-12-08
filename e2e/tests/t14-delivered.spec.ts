import { test, expect } from "../fixtures";
import { reset, adminLogin, portalLogin, urls } from "./helpers";

async function seed(status: string, title: string) {
  const r = await fetch(`${urls.api}/test/seed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ letters: [{ title, body: "Body text", recipientEmail: "alice@example.test", status }] }),
  });
  expect(r.status).toBe(201);
  return (await r.json()).letters[0];
}

test.describe("Status delivered", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("T14 seed accepts delivered and the legacy ready alias, both stored as delivered", async ({ page }) => {
    const a = await seed("delivered", "Seeded delivered");
    const b = await seed("ready", "Seeded alias");
    expect(a.status).toBe("delivered");
    expect(b.status).toBe("delivered");

    await adminLogin(page);
    const row = page.getByRole("row").filter({ hasText: "Seeded alias" });
    await expect(row.getByRole("cell", { name: "delivered", exact: true })).toBeVisible();
    await expect(row.getByText("ready")).toHaveCount(0);

    await portalLogin(page, "alice");
    const inboxRow = page.getByRole("row").filter({ hasText: "Seeded delivered" });
    await expect(inboxRow.getByRole("cell", { name: "delivered", exact: true })).toBeVisible();
    await expect(inboxRow.getByRole("link", { name: "Seeded delivered" })).toBeVisible();
    await inboxRow.getByRole("link", { name: "Seeded delivered" }).click();
    await expect(page.getByText("Status: delivered")).toBeVisible();
    await expect(page.getByRole("article", { name: "Letter content" })).toHaveText("Body text");
  });

  test("T14 inbox API reports delivered", async () => {
    await seed("delivered", "API check");
    const login = await fetch(`${urls.api}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "alice@example.test", password: "alice-pass-1" }),
    });
    const { token } = await login.json();
    const inbox = await (await fetch(`${urls.api}/inbox`, { headers: { Authorization: `Bearer ${token}` } })).json();
    expect(inbox.map((l: { status: string }) => l.status)).toEqual(["delivered"]);
  });

  test("T14 a letter still rendering is not shown as delivered", async ({ page }) => {
    const login = await fetch(`${urls.api}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@example.test", password: "admin-pass-1" }),
    });
    const { token } = await login.json();
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
    const users = await (await fetch(`${urls.api}/users`, { headers })).json();
    const alice = users.find((u: { email: string }) => u.email === "alice@example.test");
    const letter = await (await fetch(`${urls.api}/letters`, {
      method: "POST",
      headers,
      body: JSON.stringify({ title: "Rendering one", body: "Soon", recipientId: alice.id }),
    })).json();
    await fetch(`${urls.api}/letters/${letter.id}/publish`, { method: "POST", headers });

    await portalLogin(page, "alice");
    await page.goto(`${urls.portal}/letters/${letter.id}`);
    await expect(page.getByText("This letter is being prepared...")).toBeVisible();
    await expect(page.getByRole("article", { name: "Letter content" })).toHaveCount(0);
    await expect(page.getByText("Status: delivered")).toBeVisible();
    await expect(page.getByRole("article", { name: "Letter content" })).toHaveText("Soon");
  });
});
