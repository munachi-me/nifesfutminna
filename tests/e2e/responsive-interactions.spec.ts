import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL_POOLED_A ?? process.env.DATABASE_URL } } });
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
    data: { name: "E2E Responsive UI Member", email, password, campusId: campus.id },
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
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /A very long notification title/i }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const dialogBox = await dialog.boundingBox();
  expect(dialogBox).not.toBeNull();
  expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.y).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(321);
  expect(dialogBox!.y + dialogBox!.height).toBeLessThanOrEqual(601);
  expect((await documentOverflow(page)).scrollWidth).toBeLessThanOrEqual(321);
  await page.getByRole("button", { name: "Close", exact: true }).click();

  await page.goto("/directory");
  for (const [width, columns] of [[320, 2], [430, 2], [480, 3], [768, 4]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForFunction((expected) => window.innerWidth === expected, width);
    const diagnostics = await page.locator('[data-inventory-grid="grid"]').evaluate((element) => ({
      innerWidth: window.innerWidth,
      clientWidth: document.documentElement.clientWidth,
      media: window.matchMedia("(min-width: 480px)").matches,
      className: element.className,
      columns: getComputedStyle(element).gridTemplateColumns,
    }));
    console.log("GRID_DIAGNOSTICS", width, diagnostics);
    const count = await page.locator('[data-inventory-grid="grid"]').evaluate((element) =>
      getComputedStyle(element).gridTemplateColumns.split(" ").filter(Boolean).length,
    );
    expect(count, `directory grid at ${width}px`).toBe(columns);
    expect((await documentOverflow(page)).scrollWidth, `directory at ${width}px`).toBeLessThanOrEqual(width + 1);
  }
});

test("program composer preview, link input and confirmation dialog fit mobile", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 640 });
  await loginSuperAdmin(page);
  await page.goto("/super-admin/programs");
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
  const confirmDialog = page.getByRole("dialog");
  await expect(confirmDialog).toBeVisible();
  const confirmBox = await confirmDialog.boundingBox();
  expect(confirmBox).not.toBeNull();
  expect(confirmBox!.x).toBeGreaterThanOrEqual(0);
  expect(confirmBox!.y).toBeGreaterThanOrEqual(0);
  expect(confirmBox!.x + confirmBox!.width).toBeLessThanOrEqual(321);
  expect(confirmBox!.y + confirmBox!.height).toBeLessThanOrEqual(641);
  expect((await documentOverflow(page)).scrollWidth).toBeLessThanOrEqual(321);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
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
