import { expect, test } from "@playwright/test";

test("protected administration redirects to the dedicated admin login", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole("heading", { level: 1, name: "Enter your admin context." })).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Administrative position")).toBeVisible();
  await expect(page.getByLabel("Member account password")).toBeVisible();
});

test("super administrator login is separate from the member login", async ({ page }) => {
  await page.goto("/super-admin/login");
  await expect(page.getByRole("heading", { level: 1, name: "Super Administrator." })).toBeVisible();
  await expect(page.getByLabel("Username")).toBeVisible();
  await expect(page.getByRole("link", { name: "Use the administrative login" })).toBeVisible();
});
