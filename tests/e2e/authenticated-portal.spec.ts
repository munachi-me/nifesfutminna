import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
const memberEmail = `e2e-member-${Date.now()}@example.com`;
const memberPassword = "E2ePassword123!";
const memberUsername = `e2e_member_${Date.now()}`;
let memberId = "";
let photoId = "";
const notificationTitle = "E2E notification detail";
const adminNotificationTitle = "E2E admin notification detail";
const adminNotificationTitleTwo = "E2E admin notification two";

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request, baseURL }) => {
  const campus = await prisma.campus.findFirstOrThrow({ where: { key: "GK" } });
  const response = await request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL ?? "http://localhost:3000" },
    data: { name: "E2E Member", email: memberEmail, username: memberUsername, usernameNormalized: memberUsername, password: memberPassword, campusId: campus.id, birthdayDay: 14, birthdayMonth: 6 },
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
  await prisma.notification.createMany({
    data: [adminNotificationTitle, adminNotificationTitleTwo].map((title) => ({
      userId: user.id,
      title,
      body: "Administrative notification used to verify Super Administrator read controls.",
      category: "SYSTEM",
      recipientContext: "ADMIN",
      scopeCampusId: campus.id,
    })),
  });
  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: true,
      onboardingCompletedAt: new Date(),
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
  await page.fill("#login-identifier", memberEmail);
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
  const footer = page.locator("footer.app-footer");
  await expect(footer.getByText("Developed by Munachi")).toBeVisible();
  await expect(footer.getByRole("link", { name: "GitHub profile for Munachi (opens in a new tab)" })).toHaveAttribute("href", "https://github.com/munachi-me");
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
  await expect(page.getByRole("button", { name: "Mark all read" })).toBeVisible();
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

  await page.goto("/dashboard/birthdays");
  await expect(page.getByRole("heading", { level: 1, name: "Birthdays" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Who shares my birthday?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Birthdays in / })).toBeVisible();
});

test("Super Admin workspace uses the simplified control-centre shell", async ({ page }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");
  test.setTimeout(90_000);
  await loginAsSuperAdmin(page);
  await page.goto("/super-admin");

  await expect(page.getByRole("heading", { level: 1, name: "Control centre" })).toBeVisible();
  const footer = page.locator("footer.app-footer");
  await expect(footer.getByText("Developed by Munachi")).toBeVisible();
  await expect(footer.getByRole("link", { name: "GitHub profile for Munachi (opens in a new tab)" })).toHaveAttribute("href", "https://github.com/munachi-me");
  await page.goto("/super-admin/birthdays");
  await expect(page.getByRole("heading", { level: 1, name: "Birthdays" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Later this month" })).toBeVisible();
  await page.goto("/super-admin");
  await expect(page.getByRole("heading", { level: 1, name: "Control centre" })).toBeVisible();
  const sidebar = page.getByRole("navigation", { name: "Super Administration navigation" });
  await expect(sidebar.getByText("Control centre", { exact: true }).first()).toBeVisible();
  await expect(sidebar.getByText("People & organization")).toBeVisible();
  await expect(sidebar.getByText("Programs & operations")).toBeVisible();
  await expect(sidebar.getByText("System", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Account menu")).toBeVisible();
  await expect(page.locator("header a[data-notification-destination]")).toHaveAttribute("href", "/super-admin/system/notifications");
  await expect(page.locator("header").getByRole("link", { name: /profile/i })).toHaveCount(0);

  await page.goto("/super-admin/members?campus=gk");
  await expect(page.locator("table.app-table")).toBeVisible();
  const memberRow = page.locator("table.app-table tbody tr").first();
  await expect(memberRow.locator("td").first().locator('input[type="checkbox"]')).toBeVisible();
  const memberActions = memberRow.locator("td").last().getByRole("button");
  await expect(memberActions).toBeVisible();
  const membersUrl = page.url();
  await memberActions.click();
  await expect(page.getByRole("menu")).toBeVisible();
  expect(page.url()).toBe(membersUrl);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);

  for (const path of ["/super-admin/units?campus=gk", "/super-admin/families?campus=gk"]) {
    await page.goto(path);
    const row = page.locator("table.app-table tbody tr").first();
    await expect(row.locator("td").last().getByRole("button", { name: /^Actions for / })).toBeVisible();
  }

  await page.goto("/super-admin/system/notifications");
  await expect(page.getByRole("heading", { level: 1, name: "Admin notifications" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Member", exact: false })).toHaveCount(0);
  await expect(page.getByText("Administrative notifications")).toBeVisible();

  const adminNotification = page.locator("[data-notification-row]").filter({ hasText: adminNotificationTitle });
  await expect(adminNotification).toHaveAttribute("data-unread", "true");
  await adminNotification.getByRole("button", { name: `Actions for ${adminNotificationTitle}` }).click();
  await page.getByRole("menuitem", { name: "Mark as read" }).click();
  await expect(adminNotification).toHaveAttribute("data-unread", "false");
  await expect(page.getByRole("menu")).toHaveCount(0);

  const adminNotificationTwo = page.locator("[data-notification-row]").filter({ hasText: adminNotificationTitleTwo });
  await expect(adminNotificationTwo).toHaveAttribute("data-unread", "true");
  await expect(page.getByRole("button", { name: "Mark all read" })).toBeVisible();
  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect(adminNotificationTwo).toHaveAttribute("data-unread", "false");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), { timeout: 3_000 })
    .toBe(true);
});
