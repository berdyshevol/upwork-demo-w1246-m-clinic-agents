import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/guard");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("referral note as a prompt is blocked, with every PHI category found and masked", async ({ page }) => {
  await page.getByTestId("sample-referral").click();
  await expect(page.getByTestId("decision")).toHaveText("BLOCKED");
  for (const cat of ["NAME", "DOB", "MRN", "PHONE", "EMAIL", "ADDRESS", "DATE", "MEMBER_ID"]) {
    await expect(page.getByTestId("findings")).toContainText(cat);
  }
  const masked = page.getByTestId("masked");
  await expect(masked).toContainText("[NAME_1]");
  await expect(masked).not.toContainText("Maria");
  await expect(masked).not.toContainText("555-0182");
  await expect(page.getByTestId("hook-output")).toContainText('"decision": "block"');
});

test("same text in a Write tool call is masked, an SSN is always blocked, clean text is allowed", async ({ page }) => {
  await page.getByTestId("sample-referral").click();
  await page.getByText("Tool call: Write file (PreToolUse)").click();
  await expect(page.getByTestId("decision")).toHaveText("MASKED");
  await expect(page.getByTestId("hook-output")).toContainText('"permissionDecision": "ask"');
  await expect(page.getByTestId("hook-output")).toContainText("updatedInput");

  await page.getByTestId("sample-ssn").click();
  await expect(page.getByTestId("decision")).toHaveText("BLOCKED");
  await expect(page.getByTestId("hook-output")).toContainText('"permissionDecision": "deny"');

  await page.getByTestId("sample-clean").click();
  await expect(page.getByTestId("decision")).toHaveText("ALLOWED");
});

test("visitor's own pasted text is checked live", async ({ page }) => {
  await page.getByTestId("phi-input").fill("Call back Jennifer Alvarez at 804-555-0147 about her biopsy.");
  await expect(page.getByTestId("decision")).toHaveText("BLOCKED");
  await expect(page.getByTestId("masked")).toHaveText("Call back [NAME_1] at [PHONE_1] about her biopsy.");
});

test("sending through the guard writes an audit entry with ids and counts only, kept across reloads", async ({ page }) => {
  await expect(page.getByTestId("audit-empty")).toBeVisible();
  await page.getByTestId("sample-referral").click();
  await page.getByTestId("run-guard").click();
  await expect(page.getByTestId("audit-row")).toHaveCount(1);
  await page.getByText("Latest entry as stored").click();
  const json = await page.getByTestId("audit-json").innerText();
  const entry = JSON.parse(json);
  expect(entry.decision).toBe("block");
  expect(entry.phi_categories.NAME).toBe(1);
  for (const v of ["Maria", "Lopez", "0182", "00482913", "1968", "Willow"]) expect(json).not.toContain(v);

  await page.getByTestId("sample-clean").click();
  await page.getByTestId("run-guard").click();
  await expect(page.getByTestId("audit-row")).toHaveCount(1); // allowed text logs nothing

  await page.reload();
  await expect(page.getByTestId("audit-row")).toHaveCount(1);
  await page.getByTestId("clear-audit").click();
  await expect(page.getByTestId("audit-empty")).toBeVisible();
});
