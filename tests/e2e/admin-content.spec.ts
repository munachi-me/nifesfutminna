import { expect, test } from "@playwright/test";

test("super administrator content editors open without document replacement errors", async ({ page, request }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured");

  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/admin/super-login");
  await page.locator("#super-username").fill(process.env.SAU ?? "");
  await page.locator("#super-password").fill(process.env.SAP ?? "");
  await page.getByRole("button", { name: "Sign in as Super Administrator" }).click();
  await page.waitForURL((url) => url.pathname === "/admin" || url.pathname === "/admin/members");

  await page.goto("/admin/units");
  await expect(page.getByText("9 units in your scope.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "Manage GK →", exact: true })).toHaveCount(9);
  await expect(page.getByRole("link", { name: "Manage BOSSO →", exact: true })).toHaveCount(9);

  await page.goto("/admin/families");
  await expect(page.getByText("5 cohort families in your scope.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "Manage GK →", exact: true })).toHaveCount(5);
  await expect(page.getByRole("link", { name: "Manage BOSSO →", exact: true })).toHaveCount(5);

  await page.goto("/admin/system/data-cleanup");
  await expect(page.getByRole("heading", { level: 1, name: "Bulk cleanup" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Select every data set/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Permanently delete selected data", exact: true })).toBeVisible();
  await expect(page.getByLabel(/Type DELETE SELECTED DATA to confirm/)).toBeVisible();

  await page.goto("/admin/programs");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const editProgram = page.getByText("Edit program details", { exact: true }).first();
  if (await editProgram.count()) {
    await editProgram.click();
    await expect(page.getByLabel("Title").first()).toBeVisible();
  } else {
    await expect(page.getByText("No programs in your scope.")).toBeVisible();
  }

  await page.goto("/admin/announcements");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Preview post", exact: true }).click();
  await page.getByRole("button", { name: "Back to editor", exact: true }).click();

  await expect(page.getByRole("button", { name: "Create announcement", exact: true })).toBeVisible();

  const favicon = await request.get("/favicon.ico");
  expect(favicon.status()).toBe(200);
  expect(errors.filter((message) => /HierarchyRequestError|replaceWith|Only one element/.test(message))).toEqual([]);
});
