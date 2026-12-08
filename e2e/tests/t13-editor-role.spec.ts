import { test, expect } from "../fixtures";
import { reset, adminLogin, createLetter, signIn, urls } from "./helpers";

async function apiLogin(email: string, password: string) {
  const r = await fetch(`${urls.api}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  expect(r.status).toBe(200);
  return (await r.json()).token as string;
}

test.describe("Editor role", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("T13 editor drafts and edits letters but cannot send them", async ({ page }) => {
    await page.goto(urls.admin);
    await signIn(page, "editor@example.test", "editor-pass-1");
    await expect(page.getByRole("heading", { name: "Letter Studio" })).toBeVisible();
    await expect(page.getByText("Eddie Editor (editor)")).toBeVisible();

    await createLetter(page, "Editor draft", "First body", "Alice");
    const row = page.getByRole("row").filter({ hasText: "Editor draft" });
    await expect(row.getByRole("cell", { name: "draft", exact: true })).toBeVisible();
    await expect(row.getByRole("button", { name: "Send" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Publish selected" })).toHaveCount(0);

    await row.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Body").fill("Edited body");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(row.getByRole("button", { name: "Edit" })).toBeVisible();
    await expect(row.getByRole("button", { name: "Send" })).toHaveCount(0);

    await page.reload();
    await expect(page.getByText("Eddie Editor (editor)")).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: "Editor draft" })).toBeVisible();
  });

  test("T13 API: editor can list and create, publish returns 403, admin publish works", async () => {
    const editor = await apiLogin("editor@example.test", "editor-pass-1");
    const eh = { "Content-Type": "application/json", Authorization: `Bearer ${editor}` };
    const users = await (await fetch(`${urls.api}/users`, { headers: eh })).json();
    const alice = users.find((u: { email: string }) => u.email === "alice@example.test");
    expect((await fetch(`${urls.api}/letters`, { headers: eh })).status).toBe(200);
    const created = await fetch(`${urls.api}/letters`, {
      method: "POST",
      headers: eh,
      body: JSON.stringify({ title: "By editor", body: "Body", recipientId: alice.id }),
    });
    expect(created.status).toBe(201);
    const letter = await created.json();

    const denied = await fetch(`${urls.api}/letters/${letter.id}/publish`, { method: "POST", headers: eh });
    expect(denied.status).toBe(403);
    expect(await denied.json()).toEqual({ error: "Only admins can publish" });
    const after = await (await fetch(`${urls.api}/letters/${letter.id}`, { headers: eh })).json();
    expect(after.status).toBe("draft");

    const admin = await apiLogin("admin@example.test", "admin-pass-1");
    const ok = await fetch(`${urls.api}/letters/${letter.id}/publish`, {
      method: "POST",
      headers: { Authorization: `Bearer ${admin}` },
    });
    expect(ok.status).toBe(200);
  });

});

test.describe("Admin sign-in roles", () => {
  test.beforeEach(async () => {
    await reset();
  });
  test.use({ expectedErrors: ["This account cannot sign in here"] });

  test("T13 admin header shows role and portal users still cannot sign in to admin", async ({ page }) => {
    await adminLogin(page);
    await expect(page.getByText("Admin User (admin)")).toBeVisible();
    await expect(page.getByRole("button", { name: "Publish selected" })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();

    await signIn(page, "alice@example.test", "alice-pass-1");
    await expect(page.getByRole("alert")).toHaveText("This account cannot sign in here");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });
});
