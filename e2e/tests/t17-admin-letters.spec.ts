import { test, expect } from "../fixtures";
import { reset, urls, adminLogin, createLetter } from "./helpers";

async function seedDraft(title: string) {
  const r = await fetch(`${urls.api}/test/seed`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ letters: [{ title, body: "Seed body", recipientEmail: "alice@example.test" }] }),
  });
  expect(r.status).toBe(201);
  return ((await r.json()) as { letters: { id: number; recipientId: number }[] }).letters[0];
}

test.describe("Admin letters screen", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("T17 Cancel leaves edit mode and sign out unmounts the screen", async ({ page }) => {
    await adminLogin(page);
    await createLetter(page, "Cancel me", "Body", "Alice");
    const row = page.getByRole("row").filter({ hasText: "Cancel me" });
    await row.getByRole("button", { name: "Edit" }).click();
    await expect(page.getByRole("heading", { name: /^Edit letter #\d+$/ })).toBeVisible();
    await expect(page.getByRole("form", { name: "Edit letter" }).getByLabel("Title")).toHaveValue("Cancel me");
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("heading", { name: "Compose letter" })).toBeVisible();
    await expect(page.getByRole("form", { name: "Compose letter" }).getByLabel("Title")).toHaveValue("");

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("T17 Recipient column falls back to the id when the user list has no match", async ({ page }) => {
    const { recipientId } = await seedDraft("Orphan");
    await page.route("**/users", (route) => route.fulfill({ json: [] }));
    await adminLogin(page);
    const row = page.getByRole("row").filter({ hasText: "Orphan" });
    await expect(row.getByRole("cell", { name: String(recipientId), exact: true })).toBeVisible();
  });

  test.describe("API failures", () => {
    test.use({ expectedErrors: ["Letters unavailable", "already rendering"] });

    test("T17 A failed list load is shown in the form", async ({ page }) => {
      await adminLogin(page);
      await page.route("**/letters", (route) => route.request().method() === "GET"
        ? route.fulfill({ status: 500, json: { error: "Letters unavailable" } })
        : route.continue());
      await expect(page.getByRole("alert")).toHaveText("Letters unavailable");
    });

    test("T17 A failed send is shown in the form and the letter stays a draft", async ({ page }) => {
      await seedDraft("Send fails");
      await adminLogin(page);
      await page.route("**/letters/*/publish", (route) => route.fulfill({ status: 409, json: { error: "already rendering" } }));
      const row = page.getByRole("row").filter({ hasText: "Send fails" });
      await row.getByRole("button", { name: "Send" }).click();
      await expect(page.getByRole("alert")).toHaveText("already rendering");
      await expect(row.getByRole("cell", { name: "draft" })).toBeVisible();
    });
  });
});
