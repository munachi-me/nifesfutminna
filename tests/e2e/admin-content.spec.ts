import { expect, test } from "@playwright/test";

test("super administrator content editors open without document replacement errors", async ({ page, request }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured");
  test.setTimeout(90_000);

  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/super-admin/login");
  await page.locator("#super-username").fill(process.env.SAU ?? "");
  await page.locator("#super-password").fill(process.env.SAP ?? "");
  await page.getByRole("button", { name: "Sign in as Super Administrator" }).click();
  await page.waitForURL((url) => url.pathname === "/super-admin" || url.pathname === "/super-admin/members");

  await page.goto("/super-admin/units?campus=gk");
  await expect(page.getByText("campus unit records in your scope.", { exact: false })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Prayer", exact: true })).toHaveCount(1);

  await page.goto("/super-admin/families?campus=gk");
  await expect(page.getByText("campus forum records in your scope.", { exact: false })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Parah", exact: true })).toHaveCount(1);

  await page.goto("/super-admin/families");
  await expect(page.getByRole("tab", { name: "All Campuses", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("cell", { name: "Parah", exact: true })).toHaveCount(2);
  await expect(page.getByRole("columnheader", { name: "Campus", exact: true })).toBeVisible();

  await page.goto("/super-admin/units");
  await expect(page.getByRole("tab", { name: "All Campuses", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("cell", { name: "Prayer", exact: true })).toHaveCount(2);

  await page.goto("/super-admin/campuses/gk/units");
  const activeNav = page.locator('nav a[aria-current="page"]').first();
  await expect(activeNav).toContainText(/Gidan Kwano|GK/i);

  await page.goto("/super-admin/campuses/gk/services?updated=1");
  await expect(page.getByRole("heading", { level: 1, name: "Service requests" })).toBeVisible();
  await expect(page.getByText("Service request updated.", { exact: true })).toBeVisible();

  await page.goto("/super-admin/campuses/bosso/services");
  await expect(page.getByRole("heading", { level: 1, name: "Service requests" })).toBeVisible();

  await page.goto("/super-admin/campuses/gk/prayer-requests");
  await expect(page.getByRole("heading", { level: 1, name: "Prayer requests" })).toBeVisible();

  await page.goto("/super-admin/campuses/bosso/prayer-requests");
  await expect(page.getByRole("heading", { level: 1, name: "Prayer requests" })).toBeVisible();

  const legacyServices = await request.get("/campus/GK/services?updated=1", { maxRedirects: 0 });
  expect([301, 302, 307, 308]).toContain(legacyServices.status());
  expect(legacyServices.headers()["location"]).toContain("/admin/campuses/gk/services");
  expect(legacyServices.headers()["location"]).toContain("updated=1");

  const legacyAdminCampus = await request.get("/admin/campus/gk/services", { maxRedirects: 0 });
  expect([301, 302, 307, 308]).toContain(legacyAdminCampus.status());
  expect(legacyAdminCampus.headers()["location"]).toContain("/admin/campuses/gk/services");

  await page.goto("/super-admin/system/data-cleanup");
  await expect(page.getByRole("heading", { level: 1, name: "Bulk cleanup" })).toBeVisible();
  await expect(page.locator("[data-super-admin-campus-tabs]")).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: /Select every data set/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Permanently delete selected data", exact: true })).toBeVisible();
  await expect(page.getByLabel(/Type DELETE SELECTED DATA to confirm/)).toBeVisible();
  await page.getByRole("button", { name: "Permanently delete selected data", exact: true }).click();
  const cleanupDialog = page.getByRole("dialog", { name: "Permanently delete the selected data?" });
  await expect(cleanupDialog).toContainText("cannot be undone");
  await cleanupDialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(cleanupDialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/super-admin\/system\/data-cleanup$/);

  await page.goto("/super-admin/members");
  await expect(page.getByRole("columnheader", { name: /Email/ })).toHaveCount(1);
  await expect(page.getByRole("columnheader", { name: /Phone number/ })).toHaveCount(1);

  await page.goto("/super-admin/programs");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Create program" }).click();
  const programDialog = page.getByRole("dialog", { name: "Create a program" });
  await expect(programDialog).toBeVisible();
  await expect(programDialog.getByText("Program title", { exact: true })).toBeVisible();
  await programDialog.getByRole("button", { name: "Close dialog" }).click();
  await expect(programDialog).toHaveCount(0);
  const emptyPrograms = page.getByText("No programs in this campus context.");
  if (await emptyPrograms.count()) {
    await expect(emptyPrograms).toBeVisible();
  } else {
    await page.getByRole("button", { name: /^Actions for / }).first().click();
    await page.getByText("Edit program details", { exact: true }).click();
    await expect(page.getByLabel("Title").first()).toBeVisible();
    await page.keyboard.press("Escape");
  }

  await page.goto("/super-admin/programs?campus=gk");
  const gkTab = page.getByRole("tab", { name: "GK", exact: true });
  const bossoTab = page.getByRole("tab", { name: "Bosso", exact: true });
  await expect(gkTab).toHaveAttribute("aria-selected", "true");
  await expect(bossoTab).toHaveAttribute("aria-selected", "false");
  await expect(gkTab).toHaveAttribute("href", "/super-admin/campuses/gk/programs");
  await expect(bossoTab).toHaveAttribute("href", "/super-admin/campuses/bosso/programs");
  const tabStyles = await page.evaluate(() => {
    const active = document.querySelector<HTMLElement>('.app-campus-tab[aria-selected="true"]');
    const inactive = document.querySelector<HTMLElement>('.app-campus-tab[aria-selected="false"]');
    if (!active || !inactive) return null;
    const activeStyle = getComputedStyle(active);
    const inactiveStyle = getComputedStyle(inactive);
    return {
      activeBackground: activeStyle.backgroundColor,
      activeImage: activeStyle.backgroundImage,
      activeColor: activeStyle.color,
      inactiveBackground: inactiveStyle.backgroundColor,
      inactiveColor: inactiveStyle.color,
    };
  });
  expect(tabStyles).not.toBeNull();
  expect(tabStyles!.activeBackground).not.toBe("rgba(0, 0, 0, 0)");
  expect(tabStyles!.activeBackground).not.toBe(tabStyles!.inactiveBackground);
  expect(tabStyles!.activeImage).toBe("none");
  expect(tabStyles!.activeColor).not.toBe(tabStyles!.inactiveColor);

  for (const path of [
    "/super-admin/members",
    "/super-admin/families",
    "/super-admin/units",
    "/super-admin/leadership",
    "/super-admin/applications",
    "/super-admin/dcg",
    "/super-admin/forum-promotion",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("tab", { name: "All Campuses", exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tab", { name: "GK", exact: true })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Bosso", exact: true })).toBeVisible();
  }

  await page.goto("/super-admin/system/notifications");
  await expect(page.getByRole("heading", { level: 1, name: "Admin notifications" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Member", exact: false })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Admin", exact: false })).toHaveCount(0);
  await expect(page.getByText("Administrative notifications")).toBeVisible();

  await page.goto("/super-admin/system/roles");
  await expect(page.getByRole("heading", { level: 1, name: "Role assignments" })).toBeVisible();
  await expect(page.locator("[data-super-admin-campus-tabs]")).toHaveCount(0);
  await expect(page.getByText(/active assignment/)).toBeVisible();

  await page.goto("/super-admin/campuses/gk/system/roles");
  await expect(page.getByRole("tab", { name: "GK", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: "Bosso", exact: true })).toBeVisible();

  await page.goto("/super-admin/announcements");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const createAnnouncement = page.locator("#app-main").getByRole("button", { name: "Create announcement", exact: true });
  await expect(createAnnouncement).toBeVisible();
  await createAnnouncement.click();
  await page.getByRole("button", { name: "Preview post", exact: true }).click();
  await page.getByRole("button", { name: "Back to editor", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Create announcement", exact: true })).toBeVisible();

  const favicon = await request.get("/favicon.ico");
  expect(favicon.status()).toBe(200);
  expect(errors.filter((message) => /HierarchyRequestError|replaceWith|Only one element/.test(message))).toEqual([]);
});
