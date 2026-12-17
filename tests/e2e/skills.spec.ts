import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/skills");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("catalog lists every skill with owner, version, eval score and history", async ({ page }) => {
  const catalog = page.getByTestId("catalog");
  for (const s of ["prior-auth-letter", "referral-intake-summary", "appointment-reminder-copy", "billing-code-check", "morning-huddle-summary"]) {
    await expect(catalog.getByTestId(`skill-row-${s}`)).toBeVisible();
  }
  await expect(page.getByTestId("version-prior-auth-letter")).toHaveText("v1.3");
  await expect(page.getByTestId("evals-referral-intake-summary")).toContainText("4/4");
  await expect(catalog).toContainText("Front Desk & Scheduling");
  await page.getByTestId("skill-row-billing-code-check").click();
  await expect(page.getByTestId("skill-detail")).toContainText("Billing code check");
  await expect(page.getByTestId("history")).toContainText("Modifier 25 check");
});

test("improvement loop: feedback -> SKILL.md diff -> evals before/after -> publish to every department", async ({ page }) => {
  // 1. feedback, each mapped to a check
  await expect(page.getByTestId("step-feedback")).toContainText("payer's medical policy number");
  await expect(page.getByTestId("step-feedback")).toContainText("policy_ref");
  // 2. diff
  await page.getByTestId("to-diff").click();
  const diff = page.getByTestId("diff");
  await expect(diff.locator('[data-kind="add"]').filter({ hasText: "Payer policy reference" }).first()).toBeVisible();
  await expect(diff.locator('[data-kind="del"]').first()).toBeVisible();
  // publish is locked before evals
  await page.getByTestId("step-4").click();
  await expect(page.getByTestId("publish")).toBeDisabled();
  // 3. evals
  await page.getByTestId("step-2").click();
  await page.getByTestId("run-evals").click();
  await expect(page.getByTestId("pass-before")).toHaveText("0%");
  await expect(page.getByTestId("pass-after")).toHaveText("100%");
  await expect(page.getByTestId("gate")).toContainText("Passed");
  await page.getByTestId("eval-case-pa-05").click();
  await expect(page.getByTestId("output-v1.4")).toContainText("Payer policy reference: MISSING");
  await expect(page.getByTestId("output-v1.3")).toContainText("Payer policy reference line present");
  // 4. publish
  await page.getByTestId("publish").click();
  await expect(page.getByTestId("published-banner")).toBeVisible();
  await expect(page.getByTestId("rollout")).toContainText("Orthopedics");
  await expect(page.getByTestId("rollout").getByText("v1.4")).toHaveCount(4);
  await expect(page.getByTestId("version-prior-auth-letter")).toHaveText("v1.4");
  await expect(page.getByTestId("evals-prior-auth-letter")).toContainText("8/8");
  await page.getByTestId("skill-row-prior-auth-letter").click();
  await expect(page.getByTestId("history")).toContainText("v1.4");

  // persisted in this browser only
  await page.reload();
  await expect(page.getByTestId("version-prior-auth-letter")).toHaveText("v1.4");
  await page.getByTestId("reset-loop").click();
  await expect(page.getByTestId("version-prior-auth-letter")).toHaveText("v1.3");
});
