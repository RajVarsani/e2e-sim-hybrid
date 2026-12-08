import { test, expect } from "../fixtures";
import { reset, adminLogin, urls } from "./helpers";

test.describe("Letter templates", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("T01 Save a template, reload, start a letter from it", async ({ page }) => {
    await adminLogin(page);
    const form = page.getByRole("form", { name: "Compose letter" });
    await form.getByLabel("Title").fill("Welcome pack");
    await form.getByLabel("Body").fill("Hello and welcome.");
    await form.getByRole("button", { name: "Save as template" }).click();
    await expect(page.getByText("Template saved")).toBeVisible();

    await page.reload();
    const select = page.getByLabel("Template");
    await expect(select.getByRole("option")).toHaveText(["Start from scratch", "Welcome pack"]);
    await select.selectOption({ label: "Welcome pack" });
    await expect(form.getByLabel("Title")).toHaveValue("Welcome pack");
    await expect(form.getByLabel("Body")).toHaveValue("Hello and welcome.");
    await expect(form.getByLabel("Recipient")).toHaveValue("");

    await select.selectOption({ label: "Start from scratch" });
    await expect(form.getByLabel("Title")).toHaveValue("");
  });

  test("T01 Templates API is admin only and delete works; reset clears", async ({ page }) => {
    const anon = await fetch(`${urls.api}/templates`);
    expect(anon.status).toBe(401);
    await adminLogin(page);
    const token = await page.evaluate(() => localStorage.getItem("token"));
    const h = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    const created = await fetch(`${urls.api}/templates`, { method: "POST", headers: h, body: JSON.stringify({ name: "n", title: "t", body: "b" }) });
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as { id: number };
    const bad = await fetch(`${urls.api}/templates`, { method: "POST", headers: h, body: JSON.stringify({ name: "n" }) });
    expect(bad.status).toBe(400);
    const del = await fetch(`${urls.api}/templates/${id}`, { method: "DELETE", headers: h });
    expect(del.status).toBe(200);
    const list = await fetch(`${urls.api}/templates`, { headers: h });
    expect(await list.json()).toEqual([]);
    await fetch(`${urls.api}/templates`, { method: "POST", headers: h, body: JSON.stringify({ name: "n", title: "t", body: "b" }) });
    await reset();
    const login = async (email: string, password: string) => {
      const r = await fetch(`${urls.api}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      return ((await r.json()) as { token: string }).token;
    };
    const at = await login("alice@example.test", "alice-pass-1");
    expect((await fetch(`${urls.api}/templates`, { headers: { Authorization: `Bearer ${at}` } })).status).toBe(403);
    const adm = await login("admin@example.test", "admin-pass-1");
    const after = await fetch(`${urls.api}/templates`, { headers: { Authorization: `Bearer ${adm}` } });
    expect(await after.json()).toEqual([]);
  });
});
