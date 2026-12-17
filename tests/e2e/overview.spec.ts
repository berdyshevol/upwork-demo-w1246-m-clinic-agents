import { test, expect } from "@playwright/test";

test("overview: sample banner, three demo cards, scope map, real-vs-sample, footer link", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("sample-banner")).toContainText("SAMPLE DATA");
  await expect(page.getByTestId("scope-map")).toContainText("All of it HIPAA-safe");
  await expect(page.getByTestId("real-vs-sample")).toContainText("Sample or simulated");
  await expect(page.getByTestId("install-card")).toContainText("/plugin install clinic-agents@clinic-internal");
  await expect(page.locator('footer a[href="https://oleg-berdyshev.vercel.app"]')).toBeVisible();
  await page.getByTestId("card-guard").click();
  await expect(page).toHaveURL(/\/guard$/);
});
