import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
let recordId = "";

test.beforeAll(async () => {
  const record = await prisma.emailDeliveryRecord.create({
    data: {
      toEmail: "e2e-email-table@example.com",
      subject: "E2E email delivery table subject",
      template: "e2e-table-template",
      category: "SYSTEM",
      status: "SENT",
      attempts: 1,
      maxAttempts: 5,
      acceptedAt: new Date(),
      queuedAt: new Date(),
    },
  });
  recordId = record.id;
});

test.afterAll(async () => {
  if (recordId) await prisma.emailDeliveryRecord.deleteMany({ where: { id: recordId } });
  await prisma.$disconnect();
});

test("email delivery records scroll inside the table container", async ({ page }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");
  test.setTimeout(60_000);

  await page.goto("/super-admin/login");
  await page.locator("#super-username").fill(process.env.SAU ?? "");
  await page.locator("#super-password").fill(process.env.SAP ?? "");
  await page.getByRole("button", { name: "Sign in as Super Administrator" }).click();
  await page.waitForURL((url) => url.pathname === "/super-admin" || url.pathname === "/super-admin/members" || url.pathname === "/super-admin/campuses/gk/members");

  await page.goto("/super-admin/system/email");
  const scroller = page.locator("[data-email-delivery-scroll]");
  await expect(scroller).toBeVisible();
  await expect(scroller.locator("table")).toBeVisible();

  await page.setViewportSize({ width: 390, height: 900 });
  await expect
    .poll(() => scroller.evaluate((element) => element.scrollWidth > element.clientWidth), { timeout: 5_000 })
    .toBe(true);
  const metrics = await scroller.evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }));
  expect(metrics.scrollWidth).toBeGreaterThan(metrics.clientWidth);

  const tableWidth = await scroller.locator("table").evaluate((element) => element.getBoundingClientRect().width);
  expect(tableWidth).toBeGreaterThanOrEqual(1080);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});
