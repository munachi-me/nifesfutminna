import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const email = `e2e-responsive-ui-${Date.now()}@example.com`;
const password = "E2ePassword123!";
let memberId = "";
let photoId = "";

async function documentOverflow(page: Page) {
  return page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    scrollWidth: document.body.scrollWidth,
  }));
}

function lagosBirthday() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    day: "2-digit",
    month: "2-digit",
  }).formatToParts(new Date());
  const part = (type: "day" | "month") => Number(parts.find((entry) => entry.type === type)?.value);
  return { day: part("day"), month: part("month") };
}

async function loginMember(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
}

async function loginSuperAdmin(page: Page) {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");
  await page.goto("/super-admin/login");
  await page.locator("#super-username").fill(process.env.SAU ?? "");
  await page.locator("#super-password").fill(process.env.SAP ?? "");
  await page.getByRole("button", { name: "Sign in as Super Administrator" }).click();
  await page.waitForURL((url) => url.pathname.startsWith("/super-admin") && !url.pathname.includes("/login"), { timeout: 30_000 });
}

test.beforeAll(async ({ request }) => {
  const campus = await prisma.campus.findFirstOrThrow({ where: { key: "GK" } });
  const response = await request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL },
    data: { name: "E2E Responsive UI Member", email, username: email.split("@")[0]!.replace(/[^a-z0-9_]/gi, "_").slice(0, 30), usernameNormalized: email.split("@")[0]!.replace(/[^a-z0-9_]/gi, "_").slice(0, 30), password, campusId: campus.id, birthdayDay: 14, birthdayMonth: 6 },
  });
  expect(response.ok()).toBeTruthy();
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  memberId = user.id;
  const photo = await prisma.storedFile.create({
    data: {
      storageKey: `e2e-responsive-ui-photo-${Date.now()}`,
      category: "PROFILE_PHOTO",
      ownerId: memberId,
      uploadedById: memberId,
      visibility: "PUBLIC",
      mimeType: "image/png",
      sizeBytes: 1024,
      originalName: "Responsive UI member.png",
      secureUrl: `${baseURL}/nifes-logo.png`,
      resourceType: "image",
      format: "png",
      scopeCampusId: campus.id,
    },
  });
  photoId = photo.id;
  await prisma.user.update({
    where: { id: memberId },
    data: {
      emailVerified: true,
      onboardingCompletedAt: new Date(),
      campusId: campus.id,
      department: "Computer Engineering",
      academicLevel: "400",
      gender: "MALE",
      location: "Main Campus",
      phone: "+2348000000000",
      photoFileId: photo.id,
    },
  });
  await prisma.notification.create({
    data: {
      userId: memberId,
      title: "A very long notification title that should wrap safely inside the mobile dialog without pushing the page sideways",
      body: "This notification body contains a long unbroken reference https://example.com/a/very/long/path/that/should/wrap/instead/of/widening/the/dialog and enough text to make the dialog scroll internally on a short mobile screen. ".repeat(4),
      category: "SYSTEM",
    },
  });
});

test.afterAll(async () => {
  if (memberId) {
    await prisma.notification.deleteMany({ where: { userId: memberId } });
    await prisma.user.deleteMany({ where: { id: memberId } });
  }
  if (photoId) await prisma.storedFile.deleteMany({ where: { id: photoId } });
  await prisma.$disconnect();
});

test("member notification dialog and directory grid stay inside mobile viewports", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 600 });
  await loginMember(page);

  await page.goto("/notifications");
  await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible({ timeout: 30_000 });
  const notificationRow = page.locator("[data-notification-row]").first();
  await expect(notificationRow).toHaveAttribute("data-unread", "true");
  await page.getByRole("button", { name: "A very long notification title that should wrap safely inside the mobile dialog without pushing the page sideways", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const dialogBox = await dialog.boundingBox();
  expect(dialogBox).not.toBeNull();
  expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.y).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(321);
  expect(dialogBox!.y + dialogBox!.height).toBeLessThanOrEqual(601);
  expect((await documentOverflow(page)).scrollWidth).toBeLessThanOrEqual(321);
  await expect(notificationRow).toHaveAttribute("data-unread", "false");
  await expect.poll(async () => (await prisma.notification.findFirstOrThrow({ where: { userId: memberId } })).readAt).not.toBeNull();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.reload();
  await expect(page.locator("[data-notification-row]").first()).toHaveAttribute("data-unread", "false");

  for (const [width, columns] of [[320, 2], [430, 2], [480, 2], [768, 4]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/directory?view=grid");
    const grid = page.locator('[data-inventory-grid="grid"]');
    await expect(grid).toBeVisible();
    const count = await grid.evaluate((element) =>
      getComputedStyle(element).gridTemplateColumns.split(" ").filter(Boolean).length,
    );
    expect(count, `directory grid at ${width}px`).toBe(columns);
    expect((await documentOverflow(page)).scrollWidth, `directory at ${width}px`).toBeLessThanOrEqual(width + 1);
  }
});

test("birthday banner fits mobile and tablet widths without page overflow", async ({ page }) => {
  test.setTimeout(180_000);
  const birthday = lagosBirthday();
  await prisma.user.update({
    where: { id: memberId },
    data: {
      birthdayDay: birthday.day,
      birthdayMonth: birthday.month,
      birthdayVisible: true,
      birthdayPublic: true,
    },
  });
  await loginMember(page);

  for (const width of [320, 360, 375, 390, 640]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/dashboard");
    const banner = page.locator("[data-birthday-banner]");
    await expect(banner).toBeVisible({ timeout: 30_000 });

    const box = await banner.boundingBox();
    expect(box, `birthday banner at ${width}px`).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(-1);
    expect(box!.x + box!.width, `birthday banner at ${width}px`).toBeLessThanOrEqual(width + 1);
    expect((await documentOverflow(page)).scrollWidth, `dashboard at ${width}px`).toBeLessThanOrEqual(width + 1);

    const clipped = await banner.evaluate((card) => {
      const cardRect = card.getBoundingClientRect();
      return [...card.querySelectorAll<HTMLElement>("h2, p, button, a, [data-profile-image], img")]
        .filter((node) => {
          const rect = node.getBoundingClientRect();
          return rect.width > 0 && (rect.left < cardRect.left - 1 || rect.right > cardRect.right + 1);
        })
        .map((node) => node.tagName.toLowerCase());
    });
    expect(clipped, `birthday content at ${width}px`).toEqual([]);
  }
});

test("program composer preview, link input and confirmation dialog fit mobile", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 640 });
  await loginSuperAdmin(page);
  await page.goto("/super-admin/programs");
  await page.getByRole("button", { name: "Create program", exact: true }).click();
  const composer = page.locator("#create-program");
  await expect(composer).toBeVisible();

  const clippedFields = await composer.evaluate((root) => {
    const rootRect = root.getBoundingClientRect();
    return [...root.querySelectorAll<HTMLElement>("input, select, textarea")]
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && (rect.right > rootRect.right + 1 || rect.left < rootRect.left - 1);
      })
      .map((element) => element.getAttribute("name") ?? element.tagName.toLowerCase());
  });
  expect(clippedFields).toEqual([]);

  await composer.getByRole("button", { name: "Link", exact: true }).click();
  const linkRow = composer.locator('input[aria-label="Link URL"]').locator("..");
  const linkBox = await linkRow.boundingBox();
  expect(linkBox).not.toBeNull();
  expect(linkBox!.x + linkBox!.width).toBeLessThanOrEqual(321);

  await composer.getByRole("button", { name: "Preview", exact: true }).first().click();
  await expect(page.locator("#program-preview")).toBeVisible();
  expect((await documentOverflow(page)).scrollWidth).toBeLessThanOrEqual(321);
  await composer.getByRole("button", { name: "Back to editor", exact: true }).click();

  const titleInput = composer.locator('input[name="title"]');
  await titleInput.fill("AnExtremelyLongUnbrokenProgramTitleThatMustWrapInsideTheConfirmationDialogOnMobile");
  await composer.getByRole("button", { name: "Publish program", exact: true }).click();
  const confirmDialog = page.getByRole("dialog", { name: "Publish this program?" });
  await expect(confirmDialog).toBeVisible();
  await page.waitForTimeout(250);
  const confirmBox = await confirmDialog.boundingBox();
  expect(confirmBox).not.toBeNull();
  expect(confirmBox!.x).toBeGreaterThanOrEqual(0);
  expect(confirmBox!.y).toBeGreaterThanOrEqual(0);
  expect(confirmBox!.x + confirmBox!.width).toBeLessThanOrEqual(321);
  expect(confirmBox!.y + confirmBox!.height).toBeLessThanOrEqual(641);
  expect((await documentOverflow(page)).scrollWidth).toBeLessThanOrEqual(321);
  await confirmDialog.getByRole("button", { name: "Cancel", exact: true }).click();
});

test("row action menus and mobile navigation stay inside the viewport", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 640 });
  await loginSuperAdmin(page);

  await page.goto("/super-admin/programs");
  const actionButton = page.getByRole("button", { name: /^Actions for / }).first();
  if (await actionButton.count()) {
    await actionButton.click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    const menuBox = await menu.boundingBox();
    expect(menuBox).not.toBeNull();
    expect(menuBox!.x).toBeGreaterThanOrEqual(0);
    expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(321);
    await page.keyboard.press("Escape");
  }

  await page.getByRole("button", { name: "Open navigation" }).click();
  const navigation = page.getByRole("dialog", { name: /menu/i });
  await expect(navigation).toBeVisible();
  const navBox = await navigation.boundingBox();
  expect(navBox).not.toBeNull();
  expect(navBox!.x).toBeGreaterThanOrEqual(0);
  expect(navBox!.x + navBox!.width).toBeLessThanOrEqual(321);
  expect((await documentOverflow(page)).scrollWidth).toBeLessThanOrEqual(321);
  await page.keyboard.press("Escape");
  await expect(navigation).toBeHidden();
});
