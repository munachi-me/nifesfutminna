import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("forum preview opens in place without navigating away", async ({ page }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");
  const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
  const forum = await prisma.campusFamily.findFirst({
    where: { campusId: campus.id, isActive: true, academicLevel: { not: "500" } },
    orderBy: { academicLevel: "asc" },
  });
  test.skip(!forum, "No GK forum is available to preview.");

  await page.goto("/super-admin/login");
  await page.locator("#super-username").fill(process.env.SAU ?? "");
  await page.locator("#super-password").fill(process.env.SAP ?? "");
  await page.getByRole("button", { name: "Sign in as Super Administrator" }).click();
  await page.waitForURL((url) => url.pathname.startsWith("/super-admin") && !url.pathname.includes("/login"));

  const from = forum!.academicLevel;
  const to = String(Number(from) + 100);
  const url = `/super-admin/campuses/gk/forum-promotion?from=${from}&to=${to}`;
  await page.goto(url);
  const before = page.url();

  await page.getByRole("button", { name: "Preview change" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/Level change/i)).toBeVisible();
  await expect(dialog.getByText(`${from}L → ${to}L`).first()).toBeVisible();
  expect(page.url()).toBe(before);

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  expect(page.url()).toBe(before);
});
