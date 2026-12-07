import { expect, test } from "@playwright/test";

test("super administrator content editors open without document replacement errors", async ({ page, request }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured");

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

  await page.goto("/super-admin/system/data-cleanup");
  await expect(page.getByRole("heading", { level: 1, name: "Bulk cleanup" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Select every data set/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Permanently delete selected data", exact: true })).toBeVisible();
  await expect(page.getByLabel(/Type DELETE SELECTED DATA to confirm/)).toBeVisible();

  await page.goto("/super-admin/programs");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const editProgram = page.getByText("Edit program details", { exact: true }).first();
  if (await editProgram.count()) {
    await editProgram.click();
    await expect(page.getByLabel("Title").first()).toBeVisible();
  } else {
    await expect(page.getByText("No programs in this campus context.")).toBeVisible();
  }

  await page.goto("/super-admin/announcements");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Preview post", exact: true }).click();
  await page.getByRole("button", { name: "Back to editor", exact: true }).click();

  await expect(page.getByRole("button", { name: "Create announcement", exact: true })).toBeVisible();

  const favicon = await request.get("/favicon.ico");
  expect(favicon.status()).toBe(200);
  expect(errors.filter((message) => /HierarchyRequestError|replaceWith|Only one element/.test(message))).toEqual([]);
});
