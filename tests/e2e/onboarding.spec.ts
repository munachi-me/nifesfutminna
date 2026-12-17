import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
const stamp = Date.now();
const email = `e2e-onboarding-${stamp}@example.com`;
const username = `e2e_onboard_${stamp}`;
const password = "E2ePassword123!";
let userId = "";
let photoId = "";

test.describe.configure({ mode: "serial" });

test.afterAll(async () => {
  if (userId) await prisma.user.deleteMany({ where: { id: userId } });
  if (photoId) await prisma.storedFile.deleteMany({ where: { id: photoId } });
  await prisma.$disconnect();
});

test("registration creates an unverified account and asks for the email code", async ({ page }) => {
  await page.goto("/register");
  await expect(page.locator("#register-name")).toBeVisible();
  await expect(page.locator("#register-email")).toBeVisible();
  await expect(page.locator("#register-username")).toBeVisible();
  await expect(page.locator('input[name="password"]')).toBeHidden();
  await expect(page.locator('input[name="phone"], select[name="campus"], input[name="department"]')).toHaveCount(0);
  await page.fill("#register-name", "E2E Onboarding Member");
  await page.fill("#register-email", email);
  await page.fill("#register-username", username);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator('input[name="password"]')).toBeVisible();
  await page.locator('input[name="password"]').fill(password);
  await page.locator('#register-confirm-password').fill(password);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/verify-email/, { timeout: 20_000 });
  await expect(page.getByText(/verification code/i).first()).toBeVisible();
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  userId = user.id;
  expect(user.emailVerified).toBe(false);
  expect(user.username).toBe(username.toLowerCase());

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
});

test("a verified member without onboarding is sent to the onboarding step and can finish", async ({ page, baseURL }) => {
  const campus = await prisma.campus.findFirstOrThrow({ where: { key: "GK" } });
  const photo = await prisma.storedFile.create({
    data: {
      storageKey: `e2e-onboarding-photo-${stamp}`,
      category: "PROFILE_PHOTO",
      ownerId: userId,
      uploadedById: userId,
      visibility: "PUBLIC",
      mimeType: "image/png",
      sizeBytes: 1024,
      originalName: "Onboarding member.png",
      secureUrl: `${baseURL}/nifes-logo.png`,
      resourceType: "image",
      format: "png",
      scopeCampusId: campus.id,
    },
  });
  photoId = photo.id;
  await prisma.user.update({
    where: { id: userId },
    data: { emailVerified: true, photoFileId: photo.id },
  });

  await page.goto("/login");
  await page.fill("#login-identifier", username.toUpperCase());
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/onboarding$/, { timeout: 20_000 });

  await page.fill("#onboarding-phone", "08000000000");
  await page.selectOption("#onboarding-gender", "MALE");
  await page.selectOption('select[name="birthdayDay"]', "14");
  await page.selectOption('select[name="birthdayMonth"]', "6");
  await page.getByRole("button", { name: "Continue" }).click();

  await page.selectOption("#onboarding-level", "300");
  await page.fill("#onboarding-department", "Computer Engineering");
  await page.getByRole("button", { name: "Continue" }).click();

  await page.selectOption("#onboarding-campus", "GK");
  await page.fill("#onboarding-location", "Hostel");
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Finish and open portal" }).click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
  const completed = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  expect(completed.onboardingCompletedAt).not.toBeNull();
});
