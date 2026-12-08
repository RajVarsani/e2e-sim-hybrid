import { test, expect } from "../fixtures";
import { reset, urls, signIn } from "./helpers";

const LOCKED = "Too many attempts. Try again in 10 minutes.";

async function login(email: string, password: string) {
  const r = await fetch(`${urls.api}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return { status: r.status, body: await r.json() };
}

test.describe("Login lockout", () => {
  test.use({ expectedErrors: ["Invalid email or password", LOCKED] });

  test.beforeEach(async () => {
    await reset();
  });

  test("T20 API locks an email after 5 failures, even with the right password, and reset clears it", async () => {
    for (let i = 0; i < 5; i++) {
      const r = await login("alice@example.test", "wrong");
      expect(r.status).toBe(401);
      expect(r.body).toEqual({ error: "Invalid email or password" });
    }
    const locked = await login("alice@example.test", "alice-pass-1");
    expect(locked.status).toBe(429);
    expect(locked.body).toEqual({ error: LOCKED });

    const bob = await login("bob@example.test", "bob-pass-1");
    expect(bob.status).toBe(200);

    await reset();
    const after = await login("alice@example.test", "alice-pass-1");
    expect(after.status).toBe(200);
  });

  test("T20 Failures count per email regardless of case and surrounding spaces", async () => {
    for (const email of ["ALICE@example.test", "Alice@Example.test", " alice@example.test ", "ALICE@EXAMPLE.TEST", "alice@example.test"]) {
      expect((await login(email, "wrong")).status).toBe(401);
    }
    const locked = await login("alice@example.test", "alice-pass-1");
    expect(locked.status).toBe(429);
    expect(locked.body).toEqual({ error: LOCKED });
  });

  test("T20 A successful login before the limit resets the counter", async () => {
    for (let i = 0; i < 4; i++) expect((await login("alice@example.test", "wrong")).status).toBe(401);
    expect((await login("alice@example.test", "alice-pass-1")).status).toBe(200);
    for (let i = 0; i < 4; i++) expect((await login("alice@example.test", "wrong")).status).toBe(401);
    expect((await login("alice@example.test", "alice-pass-1")).status).toBe(200);
  });

  test("T20 Admin sign-in shows the lockout message", async ({ page }) => {
    await page.goto(urls.admin);
    await signIn(page, "admin@example.test", "wrong-pass");
    await expect(page.getByRole("alert")).toHaveText("Invalid email or password");
    for (let i = 0; i < 4; i++) await login("admin@example.test", "wrong-pass");
    await page.getByLabel("Password").fill("admin-pass-1");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toHaveText(LOCKED);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });

  test("T20 Portal sign-in shows the lockout message", async ({ page }) => {
    for (let i = 0; i < 5; i++) await login("alice@example.test", "wrong-pass");
    await page.goto(urls.portal);
    await signIn(page, "alice@example.test", "alice-pass-1");
    await expect(page.getByRole("alert")).toHaveText(LOCKED);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });
});
