import { expect, test } from "@playwright/test";

async function loginAsSuperAdmin(page: import("@playwright/test").Page) {
  await page.goto("/super-admin/login");
  await page.fill("#super-username", process.env.SAU ?? "");
  await page.fill("#super-password", process.env.SAP ?? "");
  await page.click("button[type=submit]");
  await page.waitForURL((url) => url.pathname === "/super-admin");
}

test("authenticated theme persists across navigation and reloads", async ({ page }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");

  await loginAsSuperAdmin(page);
  await page.goto("/super-admin");
  await page.evaluate(() => window.scrollTo(0, 0));

  const toggle = page.getByRole("button", { name: /Switch to (dark|light) theme/ });
  await expect(toggle).toBeVisible();

  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".app-theme")).toHaveCSS("color-scheme", "dark");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(toggle).toBeVisible();

  await page.goto("/super-admin/members");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".app-theme")).toBeVisible();

  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("theme toggle is keyboard accessible and the public site stays light", async ({ page }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");

  await loginAsSuperAdmin(page);
  await page.goto("/super-admin");
  const toggle = page.getByRole("button", { name: /Switch to (dark|light) theme/ });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".public-site")).toHaveCSS("background-color", "rgb(243, 239, 230)");
});

test("mobile navigation opens, closes and collapses on desktop", async ({ page }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");

  await loginAsSuperAdmin(page);
  await page.goto("/super-admin");
  await page.setViewportSize({ width: 375, height: 812 });

  const open = page.getByRole("button", { name: "Open navigation" });
  await expect(open).toBeVisible();
  await open.click();
  await expect(page.getByRole("navigation", { name: "Administration navigation" })).toBeVisible();
  await expect(page.locator("aside.app-sidebar")).toHaveClass(/translate-x-0/);
  await page.getByRole("button", { name: "Close navigation" }).last().click();
  await expect(page.locator("aside.app-sidebar")).toHaveClass(/-translate-x-full/);

  await page.setViewportSize({ width: 1440, height: 900 });
  const collapse = page.getByRole("button", { name: "Collapse sidebar" });
  await expect(collapse).toBeVisible();
  await collapse.click();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-pressed", "true");
});
