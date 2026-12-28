import { expect, test } from "@playwright/test";

test("GK and BOSSO leadership tabs expose all three assignment sections", async ({ page }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured");
  test.setTimeout(120_000);

  await page.goto("/super-admin/login");
  await page.locator("#super-username").fill(process.env.SAU ?? "");
  await page.locator("#super-password").fill(process.env.SAP ?? "");
  await page.getByRole("button", { name: "Sign in as Super Administrator" }).click();
  await page.waitForURL((url) => url.pathname.startsWith("/super-admin") && !url.pathname.includes("/login"), { timeout: 30_000 });

  for (const [path, campus] of [
    ["/super-admin/campuses/gk/leadership", "GK"],
    ["/super-admin/campuses/bosso/leadership", "BOSSO"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: `Main House Excos · ${campus}`, exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: `Unit Heads · ${campus}`, exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: `Family Heads · ${campus}`, exact: true })).toBeVisible();

    const unitHeadAction = page.getByRole("button", { name: "Manage Prayer Unit Head", exact: true });
    await expect(unitHeadAction).toBeVisible();
    await unitHeadAction.click();
    const menu = page.getByRole("menu", { name: "Manage Prayer Unit Head" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("combobox")).toBeVisible();
    await expect(menu.getByRole("button", { name: /Replace Unit Head|Set Unit Head/ })).toBeVisible();
    await page.keyboard.press("Escape");

    const familyHeadAction = page.getByRole("button", { name: "Manage Parah Family Head", exact: true });
    await expect(familyHeadAction).toBeVisible();
    await familyHeadAction.click();
    const familyMenu = page.getByRole("menu", { name: "Manage Parah Family Head" });
    await expect(familyMenu).toBeVisible();
    await expect(familyMenu.getByRole("combobox")).toBeVisible();
    await expect(familyMenu.getByRole("button", { name: /Replace Family Head|Set Family Head/ })).toBeVisible();
    await page.keyboard.press("Escape");
  }

  await page.goto("/super-admin/leadership");
  for (const campus of ["GK", "BOSSO"]) {
    await expect(page.getByRole("heading", { name: `Main House Excos · ${campus}`, exact: true })).toHaveCount(1);
    await expect(page.getByRole("heading", { name: `Unit Heads · ${campus}`, exact: true })).toHaveCount(1);
    await expect(page.getByRole("heading", { name: `Family Heads · ${campus}`, exact: true })).toHaveCount(1);
  }
});
