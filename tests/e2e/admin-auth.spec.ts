import { expect, test } from "@playwright/test";

test("protected administration redirects to the dedicated admin login", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole("heading", { level: 1, name: "Enter your admin context." })).toBeVisible();
  await expect(page.getByLabel("Email or username")).toBeVisible();
  await expect(page.getByLabel("Administrative position")).toBeVisible();
  await expect(page.getByLabel("Member account password")).toBeVisible();
});

test("super administrator login is separate from the member login", async ({ page }) => {
  await page.goto("/super-admin/login");
  await expect(page.getByRole("heading", { level: 1, name: "Super Administrator." })).toBeVisible();
  await expect(page.getByLabel("Username")).toBeVisible();
  await expect(page.getByRole("link", { name: "Use the administrative login" })).toBeVisible();
});

test("Super Administrator pages require the dedicated Super Administrator session", async ({ page }) => {
  await page.goto("/super-admin/system");
  await expect(page).toHaveURL(/\/super-admin\/login$/);
});

test("a Super Administrator session never opens the ordinary admin workspace", async ({ page }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");

  await page.goto("/super-admin/login");
  await page.locator("#super-username").fill(process.env.SAU ?? "");
  await page.locator("#super-password").fill(process.env.SAP ?? "");
  await page.getByRole("button", { name: "Sign in as Super Administrator" }).click();
  await page.waitForURL((url) => url.pathname === "/super-admin");

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);

  await page.goto("/super-admin");
  await expect(page).toHaveURL(/\/super-admin$/);
});

test("notification inboxes remain protected by their own workspace", async ({ page }) => {
  await page.goto("/admin/notifications");
  await expect(page).toHaveURL(/\/admin\/login$/);

  await page.goto("/super-admin/system/notifications");
  await expect(page).toHaveURL(/\/super-admin\/login$/);

  await page.goto("/notifications");
  await expect(page).toHaveURL(/\/login$/);
});

test("Super Administrator campus dashboards are standalone and forum-first", async ({ page }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");

  await page.goto("/super-admin/login");
  await page.locator("#super-username").fill(process.env.SAU ?? "");
  await page.locator("#super-password").fill(process.env.SAP ?? "");
  await page.getByRole("button", { name: "Sign in as Super Administrator" }).click();
  await page.waitForURL((url) => url.pathname === "/super-admin");

  for (const [key, name] of [["gk", /Gidan Kwano/i], ["bosso", /Bosso/i]] as const) {
    await page.goto(`/super-admin/campuses/${key}`);
    await expect(page).not.toHaveURL(/\/super-admin\/members$/);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.getByRole("link", { name: "Campus members" })).toBeVisible();
    await expect(page.getByText(/Campus forums/i).first()).toBeVisible();

    const headings = await page.locator("h2, h3").allTextContents();
    const forums = headings.findIndex((title) => title.trim() === "Forums");
    const units = headings.findIndex((title) => title.trim() === "Units");
    if (forums >= 0 && units >= 0) expect(forums).toBeLessThan(units);
  }
});
