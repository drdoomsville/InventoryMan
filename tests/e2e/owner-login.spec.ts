import { test, expect } from "@playwright/test";
import { seedUsers, OWNER } from "./seed";

test.describe("Owner login flow", () => {
  test.beforeAll(async () => {
    await seedUsers();
  });

  test("signs in via email/password and lands on admin", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("email").fill(OWNER.email);
    await page.getByPlaceholder("password").fill(OWNER.password);
    await page.getByRole("button", { name: /sign in/i }).click();

    await page.waitForURL(/\/admin\/items/);
    await expect(page.getByRole("heading", { name: /items/i })).toBeVisible();
    // The PIN-switcher button is the single source of truth for the active
    // operator; locate it by role so we don't collide with stray text on the
    // page that happens to contain "Owner".
    await expect(
      page.getByRole("button", { name: new RegExp(`${OWNER.fullName}\\s+owner`, "i") }),
    ).toBeVisible();
  });

  test("rejects non-owner email logins", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("email").fill("lead@e2e.local");
    await page.getByPlaceholder("password").fill("leadpass1");
    await page.getByRole("button", { name: /sign in/i }).click();

    // The (auth) error boundary always renders a "Try again" button; in dev
    // the Next overlay also shows the message, so we look for the boundary's
    // own affordance to disambiguate.
    await expect(page.getByRole("button", { name: /try again/i })).toBeVisible();
  });
});
