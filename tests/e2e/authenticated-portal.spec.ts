import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL_POOLED_A ?? process.env.DATABASE_URL } } });
const memberEmail = `e2e-member-${Date.now()}@example.com`;
const memberPassword = "E2ePassword123!";
let memberId = "";
let photoId = "";
const notificationTitle = "E2E notification detail";

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request, baseURL }) => {
  const campus = await prisma.campus.findFirstOrThrow({ where: { key: "GK" } });
  const response = await request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL ?? "http://localhost:3000" },
    data: { name: "E2E Member", email: memberEmail, password: memberPassword, campusId: campus.id, birthdayDay: 14, birthdayMonth: 6 },
  });
  expect(response.ok()).toBeTruthy();

  const user = await prisma.user.findUniqueOrThrow({ where: { email: memberEmail } });
  memberId = user.id;
  const photo = await prisma.storedFile.create({
    data: {
      storageKey: `e2e-avatar-${Date.now()}`,
      category: "PROFILE_PHOTO",
      ownerId: user.id,
      uploadedById: user.id,
      visibility: "PUBLIC",
      mimeType: "image/jpeg",
      sizeBytes: 1024,
      originalName: "avatar.jpg",
      secureUrl: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
      scopeCampusId: campus.id,
    },
  });
  photoId = photo.id;
  await prisma.notification.create({
    data: {
      userId: user.id,
      title: notificationTitle,
      body: "Open this notification to read the full message without leaving the inbox.",
      category: "PROGRAM",
      link: "/dashboard/programs",
    },
  });
  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: true,
      campusId: campus.id,
      department: "Computer Engineering",
      academicLevel: "400",
      gender: "MALE",
      photoFileId: photo.id,
    },
  });
});

test.afterAll(async () => {
  if (photoId) await prisma.storedFile.deleteMany({ where: { id: photoId } });
  if (memberId) await prisma.user.deleteMany({ where: { id: memberId } });
  await prisma.$disconnect();
});

async function loginAsMember(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.fill("#login-email", memberEmail);
  await page.fill("input[name=password]", memberPassword);
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard*");
}

async function loginAsSuperAdmin(page: import("@playwright/test").Page) {
  await page.goto("/super-admin/login");
  await page.fill("#super-username", process.env.SAU ?? "");
  await page.fill("#super-password", process.env.SAP ?? "");
  await page.click("button[type=submit]");
  await page.waitForURL((url) => url.pathname === "/super-admin");
}

test("member portal has a focused shell and redesigned dashboard", async ({ page }) => {
  test.setTimeout(60_000);
  await loginAsMember(page);

  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening), E2E/ })).toBeVisible();
  const sidebar = page.getByRole("navigation", { name: "Member portal navigation" });
  await expect(sidebar.getByText("Your space")).toBeVisible();
  await expect(sidebar.getByText("Community")).toBeVisible();
  await expect(sidebar.getByText("Engage")).toBeVisible();
  await expect(sidebar.getByText("Account", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Account menu")).toBeVisible();
  await expect(page.locator("header").getByText("Overview", { exact: true }).first()).toBeVisible();
  await expect(page.locator("header a[data-notification-destination]")).toHaveAttribute("href", "/notifications");

  await page.goto("/notifications");
  await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
  const notificationRow = page.locator("[data-notification-row]").filter({ hasText: notificationTitle });
  await expect(notificationRow.locator("[data-notification-preview]")).toHaveCSS("white-space", "nowrap");
  await expect(notificationRow.locator("[data-notification-preview]")).toHaveCSS("text-overflow", "ellipsis");
  await page.getByRole("button", { name: notificationTitle, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Open this notification to read the full message")).toBeVisible();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.goto("/dashboard/programs", { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: "Programs" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Upcoming" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "Past" })).toBeVisible();

  await page.goto("/birthdays");
  await expect(page.getByRole("heading", { level: 1, name: "Birthdays" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Who shares my birthday?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Birthdays in / })).toBeVisible();
});

test("Super Admin workspace uses the simplified control-centre shell", async ({ page }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");
  await loginAsSuperAdmin(page);
  await page.goto("/super-admin");

  await expect(page.getByRole("heading", { level: 1, name: "Control centre" })).toBeVisible();
  await page.goto("/super-admin/birthdays");
  await expect(page.getByRole("heading", { level: 1, name: "Birthdays" })).toBeVisible();
  await expect(page.getByText("Who shares my birthday?")).toBeVisible();
  await page.goto("/super-admin");
  await expect(page.getByRole("heading", { level: 1, name: "Control centre" })).toBeVisible();
  const sidebar = page.getByRole("navigation", { name: "Administration navigation" });
  await expect(sidebar.getByText("Control centre", { exact: true }).first()).toBeVisible();
  await expect(sidebar.getByText("People & organization")).toBeVisible();
  await expect(sidebar.getByText("Programs & operations")).toBeVisible();
  await expect(sidebar.getByText("System", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Account menu")).toBeVisible();
  await expect(page.locator("header a[data-notification-destination]")).toHaveAttribute("href", "/super-admin/system/notifications");
  await expect(page.locator("header").getByRole("link", { name: /profile/i })).toHaveCount(0);

  await page.goto("/super-admin/members?campus=gk");
  await expect(page.locator("table.app-table")).toBeVisible();

  await page.goto("/super-admin/system/notifications");
  await expect(page.getByRole("heading", { level: 1, name: "Admin notifications" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Member", exact: false })).toHaveCount(0);
  await expect(page.getByText("Administrative notifications")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});
