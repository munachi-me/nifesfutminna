import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const senderEmail = `e2e-note-sender-${suffix}@example.com`;
const recipientEmail = `e2e-note-recipient-${suffix}@example.com`;
const password = "E2ePassword123!";
let senderId = "";
let recipientId = "";
let noteId = "";
const photoIds: string[] = [];

function lagosToday(): { day: number; month: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { day: read("day"), month: read("month") };
}

async function createPortalUser(
  request: import("@playwright/test").APIRequestContext,
  baseURL: string | undefined,
  name: string,
  email: string,
  birthday: { day: number; month: number },
) {
  const campus = await prisma.campus.findFirstOrThrow({ where: { key: "GK" } });
  const username = email.split("@")[0]!.replace(/[^a-z0-9_]/gi, "_").slice(0, 30);
  const response = await request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL ?? "http://localhost:3000" },
    data: {
      name,
      email,
      username,
      usernameNormalized: username,
      password,
      campusId: campus.id,
      birthdayDay: birthday.day,
      birthdayMonth: birthday.month,
    },
  });
  expect(response.ok()).toBeTruthy();
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  const photo = await prisma.storedFile.create({
    data: {
      storageKey: `e2e-note-photo-${user.id}`,
      category: "PROFILE_PHOTO",
      ownerId: user.id,
      uploadedById: user.id,
      visibility: "PUBLIC",
      mimeType: "image/png",
      sizeBytes: 1024,
      originalName: "E2E note member.png",
      secureUrl: `${baseURL ?? "http://localhost:3000"}/nifes-logo.png`,
      resourceType: "image",
      format: "png",
      scopeCampusId: campus.id,
    },
  });
  photoIds.push(photo.id);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: true,
      onboardingCompletedAt: new Date(),
      campusId: campus.id,
      department: "Computer Engineering",
      academicLevel: "400",
      gender: "MALE",
      phone: "+2348000000000",
      photoFileId: photo.id,
      birthdayVisible: true,
      birthdayPublic: true,
    },
  });
  return user.id;
}

async function login(page: import("@playwright/test").Page, email: string) {
  await page.goto("/login");
  await page.fill("#login-identifier", email);
  await page.fill("input[name=password]", password);
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard*", { timeout: 30_000 });
}

async function dismissBirthdayPopup(page: import("@playwright/test").Page) {
  const close = page.getByRole("button", { name: "Close flyer preview" }).first();
  if (await close.count()) {
    await close.click({ force: true }).catch(() => undefined);
  }
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request, baseURL }) => {
  const birthday = lagosToday();
  senderId = await createPortalUser(request, baseURL, "E2E Note Sender", senderEmail, { day: 3, month: 3 });
  recipientId = await createPortalUser(request, baseURL, "E2E Note Celebrant", recipientEmail, birthday);
});

test.afterAll(async () => {
  if (recipientId) {
    const notes = await prisma.birthdayNote.findMany({ where: { recipientId }, select: { id: true } });
    if (notes.length) {
      await prisma.auditLog.deleteMany({ where: { entityType: "BirthdayNote", entityId: { in: notes.map((note) => note.id) } } });
    }
  }
  if (senderId || recipientId) {
    const ids = [senderId, recipientId].filter(Boolean);
    await prisma.notification.deleteMany({ where: { userId: { in: ids } } });
    await prisma.emailDeliveryRecord.deleteMany({ where: { relatedUserId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
  if (photoIds.length) await prisma.storedFile.deleteMany({ where: { id: { in: photoIds } } });
  await prisma.$disconnect();
});

test("a member can send an anonymous birthday note from a today's birthday card", async ({ page }) => {
  test.setTimeout(90_000);
  await login(page, senderEmail);
  await dismissBirthdayPopup(page);

  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/dashboard/birthdays", { waitUntil: "domcontentloaded" });
    const card = page.locator('[data-profile-card="birthday"]').filter({ hasText: "E2E Note Celebrant" }).first();
    await expect(card).toBeVisible();
    const metrics = await card.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return {
        width: rect.width,
        right: rect.right,
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
        documentScrollWidth: document.documentElement.scrollWidth,
        documentClientWidth: document.documentElement.clientWidth,
      };
    });
    expect(metrics.width).toBeLessThanOrEqual(width);
    expect(metrics.right).toBeLessThanOrEqual(width + 1);
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
    expect(metrics.documentScrollWidth).toBeLessThanOrEqual(metrics.documentClientWidth + 1);
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/dashboard/birthdays");
  const noteButton = page.getByRole("button", { name: "Send a birthday note to E2E Note Celebrant" });
  await expect(noteButton).toBeVisible();
  await noteButton.click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Send a birthday note to E2E Note Celebrant")).toBeVisible();
  await dialog.getByLabel("Birthday message").fill("Happy birthday from the E2E fellowship.");
  await dialog.getByLabel("Send anonymously").check();
  await dialog.getByRole("button", { name: "Send note" }).click();
  await expect(dialog.getByText("Your birthday note is on its way.")).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toBeHidden();

  const note = await prisma.birthdayNote.findFirstOrThrow({ where: { recipientId } });
  noteId = note.id;
  expect(note.privacy).toBe("ANONYMOUS");
});

test("the celebrant reads the note and the notification links to it", async ({ page }) => {
  test.setTimeout(90_000);
  await login(page, recipientEmail);
  await dismissBirthdayPopup(page);

  await page.goto("/notifications");
  await expect(page.getByText("You received an anonymous birthday note")).toBeVisible();
  await page.goto("/dashboard/birthday-notes");
  await expect(page.getByRole("heading", { level: 1, name: "Birthday notes" })).toBeVisible();
  await expect(page.getByText("Happy birthday from the E2E fellowship.")).toBeVisible();
  await expect(page.getByText("Anonymous").first()).toBeVisible();

  await page.getByRole("link", { name: "Open note" }).first().click();
  await expect(page.getByRole("heading", { name: "Anonymous" })).toBeVisible();
  await expect(page.getByText("Happy birthday from the E2E fellowship.")).toBeVisible();
  const refreshed = await prisma.birthdayNote.findUniqueOrThrow({ where: { id: noteId } });
  expect(refreshed.readAt).not.toBeNull();
});

test("the birthday banner grows with content and never forces a 16:9 width", async ({ page }) => {
  test.setTimeout(90_000);
  await login(page, recipientEmail);

  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await dismissBirthdayPopup(page);
    const banner = page.locator("[data-birthday-banner]");
    await expect(banner).toBeVisible();
    await expect(page.getByRole("heading", { name: /Happy Birthday, E2E!/ })).toBeVisible();

    const metrics = await banner.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        width: rect.width,
        right: rect.right,
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
        aspectRatio: style.aspectRatio,
        documentScrollWidth: document.documentElement.scrollWidth,
        documentClientWidth: document.documentElement.clientWidth,
      };
    });
    expect(metrics.width).toBeLessThanOrEqual(width);
    expect(metrics.right).toBeLessThanOrEqual(width + 1);
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
    expect(metrics.aspectRatio).toBe("auto");
    expect(metrics.documentScrollWidth).toBeLessThanOrEqual(metrics.documentClientWidth + 1);
  }
});
