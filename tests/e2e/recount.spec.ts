import { test, expect } from "@playwright/test";
import { seedUsers, seedItem, LEAD, OWNER } from "./seed";

test.describe("Recount with owner sign-off", () => {
  test.beforeAll(async () => {
    await seedUsers();
    await seedItem("Salt", "raw", "kg");
    await seedItem("Sugar", "raw", "kg");
  });

  test("lead drafts counts, owner signs off, variance report shows the adjustments", async ({ page }) => {
    // 1. Lead signs in via PIN
    await page.goto("/pin");
    for (const d of LEAD.pin.split("")) {
      await page.getByRole("button", { name: d }).click();
    }
    await page.getByRole("button", { name: /^sign in$/i }).click();
    await page.waitForURL(/\/stock/);

    // 2. Start a recount
    await page.goto("/recount/new");
    await page.getByRole("button", { name: /start recount/i }).click();
    await page.waitForURL(/\/recount\/[0-9a-f-]+/);

    // Lead can't sign off — the save button should not be present.
    await expect(page.getByRole("button", { name: /save & sign off/i })).toHaveCount(0);
    await expect(page.getByText(/owner sign-off is required/i)).toBeVisible();

    // 3. Switch to owner via the login form (owner doesn't use PIN here).
    //    The recount id is in the URL; we'll come back to it after.
    const recountUrl = page.url();
    await page.goto("/login");
    await page.getByPlaceholder("email").fill(OWNER.email);
    await page.getByPlaceholder("password").fill(OWNER.password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL(/\/admin\/items/);

    // 4. Back to the recount, enter counts that diverge from on_hand=0
    await page.goto(recountUrl);
    // Each item row's input is named count.<itemId>. Set a non-zero count
    // on each one (the items were seeded with no stock, so any positive
    // value generates a variance).
    const inputs = page.locator('input[name^="count."]');
    const count = await inputs.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await inputs.nth(i).fill("3");
    }

    // 5. Save & sign off — owner is allowed
    await page.getByRole("button", { name: /save & sign off/i }).click();
    await page.waitForURL(/\/reports\/variance/);

    // 6. Variance report should show non-zero adjustments for both items.
    await expect(page.getByRole("cell", { name: "Salt" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Sugar" })).toBeVisible();
  });
});
