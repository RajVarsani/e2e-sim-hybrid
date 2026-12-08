import { test, expect } from "../fixtures";
import { reset, urls, portalLogin, signIn } from "./helpers";

test.describe("CRM client search", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("T09 Portal searches CRM clients and API filters per caller", async ({ page }) => {
    await portalLogin(page, "alice");
    await page.getByRole("button", { name: "Connect your CRM" }).click();
    await signIn(page, "crm.user@example.test", "crm-pass-1");
    await page.getByRole("button", { name: "Allow" }).click();
    await expect(page.getByRole("status")).toHaveText("Your CRM is connected");

    const clients = page.getByRole("list", { name: "CRM clients" });
    await expect(clients.getByRole("listitem")).toHaveCount(4);

    const search = page.getByLabel("Search clients");
    await search.fill("SAM");
    await expect(clients.getByRole("listitem")).toHaveCount(1);
    await expect(clients).toContainText("Sam Patel");

    await search.fill("riley.chen@");
    await expect(clients.getByRole("listitem")).toHaveCount(1);
    await expect(clients).toContainText("Riley Chen");

    await search.fill("zzz-nobody");
    await expect(page.getByText("No clients found.")).toBeVisible();
    await expect(clients.getByRole("listitem")).toHaveCount(0);

    await search.fill("");
    await expect(page.getByText("No clients found.")).toHaveCount(0);
    await expect(clients.getByRole("listitem")).toHaveCount(4);

    const token = await page.evaluate(() => localStorage.getItem("token"));
    const authed = { headers: { Authorization: `Bearer ${token}` } };
    const hit = await (await fetch(`${urls.api}/crm/clients?q=PATEL`, authed)).json();
    expect(hit.map((c: { name: string }) => c.name)).toEqual(["Sam Patel"]);
    const all = await (await fetch(`${urls.api}/crm/clients`, authed)).json();
    expect(all).toHaveLength(4);

    const bobLogin = await fetch(`${urls.api}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "bob@example.test", password: "bob-pass-1" }),
    });
    const bobToken = (await bobLogin.json()).token;
    const bobAll = await (await fetch(`${urls.api}/crm/clients`, { headers: { Authorization: `Bearer ${bobToken}` } })).json();
    expect(bobAll).toEqual([]);
    const bobHit = await (await fetch(`${urls.api}/crm/clients?q=sam`, { headers: { Authorization: `Bearer ${bobToken}` } })).json();
    expect(bobHit).toEqual([]);
    expect((await fetch(`${urls.api}/crm/clients`)).status).toBe(401);
  });
});
