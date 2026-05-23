import { test, expect } from "@playwright/test";
import { seedUsers, seedItem, STAFF } from "./seed";

test.describe("Staff logs a purchase", () => {
  test.beforeAll(async () => {
    await seedUsers();
    await seedItem("Flour", "raw", "kg");
  });

  test("PIN-in, fill form, submit — completes inside the 5s machine budget", async ({ page }) => {
    // Sign in via PIN; the action redirects to /stock.
    await page.goto("/pin");
    for (const d of STAFF.pin.split("")) {
      await page.getByRole("button", { name: d }).click();
    }
    await page.getByRole("button", { name: /^sign in$/i }).click();
    await page.waitForURL(/\/stock/);

    // Time the purchase entry from when the form loads to when the redirect
    // back to /stock fires. The spec §11 target is <10s of human time; the
    // assertion here is a much tighter machine budget — if it ever breaks,
    // something has regressed beyond the UI's own latency.
    const start = Date.now();
    await page.goto("/log/purchase");
    await page.selectOption('select[name="itemId"]', { label: "Flour (kg)" });
    await page.fill('input[name="qty"]', "5");
    await page.fill('input[name="unitCost"]', "1.50");
    await page.getByRole("button", { name: /log purchase/i }).click();
    await page.waitForURL(/\/stock/);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(5000);

    // Stock page should now show Flour with on_hand = 5.
    await expect(page.getByRole("cell", { name: "Flour" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "5", exact: true })).toBeVisible();
  });
});
