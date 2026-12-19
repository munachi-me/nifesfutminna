import { defineConfig } from "@playwright/test";

process.env.E2E_DISABLE_RATE_LIMIT = "1";
process.env.AUTH_RATE_LIMIT_DISABLED = "1";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 2 : 0,
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000" },
  workers: process.env.CI ? 1 : undefined,
  webServer: {
    command: process.env.CI ? "npm start" : "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
