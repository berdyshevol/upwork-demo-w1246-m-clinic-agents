import { test, expect } from "@playwright/test";

for (const path of ["/", "/skills", "/guard", "/agent"]) {
  test(`mobile: ${path} renders without page-level horizontal overflow`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
