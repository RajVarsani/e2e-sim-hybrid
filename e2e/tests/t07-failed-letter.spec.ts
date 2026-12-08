import { test, expect } from "../fixtures";
import { reset, portalLogin, urls } from "./helpers";

async function login(email: string, password: string) {
  const r = await fetch(`${urls.api}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return (await r.json()).token as string;
}

test.describe("Failed letter page", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("T07 a failed letter says it could not be delivered, not that it is being prepared", async ({ page }) => {
    const token = await login("admin@example.test", "admin-pass-1");
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
    const users = await (await fetch(`${urls.api}/users`, { headers })).json();
    const alice = users.find((u: { email: string }) => u.email === "alice@example.test");
    const letter = await (await fetch(`${urls.api}/letters`, {
      method: "POST",
      headers,
      body: JSON.stringify({ title: "Broken one", body: "Secret body", recipientId: alice.id }),
    })).json();
    await fetch(`${urls.api}/letters/${letter.id}/publish?forceFail=1`, { method: "POST", headers });

    await portalLogin(page, "alice");
    await page.goto(`${urls.portal}/letters/${letter.id}`);
    await expect(page.getByText("Status: rendering")).toBeVisible();
    await expect(page.getByText("This letter is being prepared...")).toBeVisible();
    await expect(page.getByText("Status: failed")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("This letter could not be delivered. Please contact support.")).toBeVisible();
    await expect(page.getByText("This letter is being prepared...")).toHaveCount(0);
    await expect(page.getByRole("article", { name: "Letter content" })).toHaveCount(0);
    await expect(page.getByText("Secret body")).toHaveCount(0);
  });
});
