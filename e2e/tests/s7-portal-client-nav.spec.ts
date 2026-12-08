import { test, expect } from "../fixtures";
import { reset, urls, portalLogin } from "./helpers";

type Marked = { __noReload?: boolean };

test.describe("Portal client-side navigation", () => {
  test.beforeEach(async () => {
    await reset();
    const r = await fetch(`${urls.api}/test/seed`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ letters: [{ title: "Nav letter", body: "Nav body text.", recipientEmail: "alice@example.test", status: "delivered" }] }),
    });
    expect(r.status).toBe(201);
  });

  test("T08 links and back button navigate without a full page load", async ({ page, context }) => {
    await portalLogin(page, "alice");
    await page.evaluate(() => { (window as Marked).__noReload = true; });
    const survived = () => page.evaluate(() => (window as Marked).__noReload === true);

    await page.getByRole("link", { name: "Nav letter" }).click();
    await expect(page).toHaveURL(`${urls.portal}/letters/1`);
    await expect(page.getByLabel("Letter content")).toHaveText("Nav body text.");
    expect(await survived()).toBe(true);

    await page.getByRole("link", { name: "Back to inbox" }).click();
    await expect(page).toHaveURL(`${urls.portal}/`);
    await expect(page.getByRole("heading", { name: "My letters" })).toBeVisible();
    expect(await survived()).toBe(true);

    await page.getByRole("link", { name: "Nav letter" }).click();
    await expect(page.getByLabel("Letter content")).toBeVisible();
    await page.getByRole("link", { name: "Portal" }).click();
    await expect(page).toHaveURL(`${urls.portal}/`);
    await expect(page.getByRole("heading", { name: "My letters" })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(`${urls.portal}/letters/1`);
    await expect(page.getByLabel("Letter content")).toHaveText("Nav body text.");
    await page.goForward();
    await expect(page).toHaveURL(`${urls.portal}/`);
    await expect(page.getByRole("heading", { name: "My letters" })).toBeVisible();
    expect(await survived()).toBe(true);

    // a modified click keeps the browser default (opens a new tab) and leaves this page alone
    const popup = context.waitForEvent("page");
    await page.getByRole("link", { name: "Nav letter" }).click({ modifiers: ["ControlOrMeta"] });
    await (await popup).close();
    await expect(page).toHaveURL(`${urls.portal}/`);

    // leaving the router tree (sign out) removes the popstate listener cleanly
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("T08 deep links still work and unknown letters link back to the inbox", async ({ page }) => {
    await portalLogin(page, "alice");
    await page.goto(`${urls.portal}/letters/1`);
    await expect(page.getByLabel("Letter content")).toHaveText("Nav body text.");

    await page.goto(`${urls.portal}/letters/999`);
    await expect(page.getByText("Letter not found.")).toBeVisible();
    await page.evaluate(() => { (window as Marked).__noReload = true; });
    await page.getByRole("link", { name: "Back to inbox" }).click();
    await expect(page).toHaveURL(`${urls.portal}/`);
    await expect(page.getByRole("heading", { name: "My letters" })).toBeVisible();
    expect(await page.evaluate(() => (window as Marked).__noReload === true)).toBe(true);
  });

  test("T08 a letter still being prepared shows the preparing message", async ({ page }) => {
    await portalLogin(page, "alice");
    await page.route("**/inbox/1", (route) => route.fulfill({
      json: { id: 1, title: "Nav letter", status: "rendering", content: null, read: false },
    }));
    await page.goto(`${urls.portal}/letters/1`);
    await expect(page.getByText("This letter is being prepared...")).toBeVisible();
    await expect(page.getByLabel("Letter content")).toHaveCount(0);
  });

  test("T08 callback with an invalid code shows failed and links back without reload", async ({ page }) => {
    await portalLogin(page, "alice");
    await page.evaluate(() => sessionStorage.setItem("crm_state", "s1"));
    await page.goto(`${urls.portal}/crm/callback?code=bad&state=s1`);
    await expect(page.getByRole("status")).toHaveText("CRM connection failed");
    await page.evaluate(() => { (window as Marked).__noReload = true; });
    await page.getByRole("link", { name: "Back to inbox" }).click();
    await expect(page).toHaveURL(`${urls.portal}/`);
    await expect(page.getByRole("heading", { name: "My letters" })).toBeVisible();
    expect(await page.evaluate(() => (window as Marked).__noReload === true)).toBe(true);
  });
});
