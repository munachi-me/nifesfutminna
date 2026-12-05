import { test, expect } from "@playwright/test";

test("public homepage renders", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Students reaching students for Christ");
});

test("health endpoint reports database status", async ({ request }) => {
  const res = await request.get("/api/health");
  expect([200, 503]).toContain(res.status());
});
