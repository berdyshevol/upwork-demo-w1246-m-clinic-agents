import { test, expect } from "@playwright/test";

test("agent page labels runs as recorded local runs and shows a posted run's log and output", async ({ page }) => {
  await page.goto("/agent");
  await expect(page.getByTestId("runs-label")).toContainText("Recorded local runs, not a live cloud service");
  await expect(page.getByTestId("run-item")).toHaveCount(3);
  await expect(page.getByTestId("agent-config")).toContainText("clinic-agents:morning-huddle-summary");

  const log = page.getByTestId("run-log");
  await expect(log.getByTestId("event-tool_call")).toHaveCount(3);
  await expect(log).toContainText("mcp__clinic__get_schedule");
  await expect(log.getByTestId("event-phi_guard")).toHaveCount(4);
  await expect(page.getByTestId("stat-guard")).toHaveText("4");

  const out = page.getByTestId("run-output");
  await expect(out).toContainText("Today at a glance");
  await expect(out).toContainText("PT-4102");
  await expect(out).toContainText("final PHI check: allow");
  for (const name of ["Maria", "Lopez", "Whitfield", "Brooks"]) await expect(out).not.toContainText(name);
});

test("guard drill run is shown as blocked before any model call", async ({ page }) => {
  await page.goto("/agent");
  await page.getByTestId("run-item").filter({ hasText: "Guard drill" }).click();
  await expect(page.getByTestId("drill-note")).toBeVisible();
  await expect(page.getByTestId("stat-tools")).toHaveText("0");
  await expect(page.getByTestId("run-output")).toContainText("PHI guard blocked the scheduled prompt");
  await expect(page.getByTestId("run-output")).not.toContainText("Maria");
});

test("schedule view contrasts what the model sees with the synthetic source export", async ({ page }) => {
  await page.goto("/agent");
  const rows = page.getByTestId("schedule-rows");
  await expect(rows).toContainText("PT-4102");
  await expect(rows).not.toContainText("Maria Lopez");
  await expect(rows).toContainText("[NAME_1] called from [PHONE_1]");
  await page.getByTestId("view-raw").click();
  await expect(rows).toContainText("Maria Lopez");
});
