import { defineConfig, devices } from "@playwright/test";

// Local: runs against a production build (next build && next start).
// Live:  BASE_URL=https://upwork-demo-w1246-m-clinic-agents.vercel.app npx playwright test
const live = process.env.BASE_URL;
const PORT = 3247;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  retries: live ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL: live ?? `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: live
    ? undefined
    : { command: `npm run build && npx next start -p ${PORT}`, url: `http://localhost:${PORT}`, timeout: 240_000, reuseExistingServer: false },
});
