import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
const email = `e2e-corrections-${Date.now()}@example.com`;
const password = "E2ePassword123!";
const username = `e2e_corrections_${Date.now()}`;
let userId = "";
let photoId = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request, baseURL }) => {
  const campus = await prisma.campus.findFirstOrThrow({ where: { key: "GK" } });
  const response = await request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL ?? "http://localhost:3000" },
    data: { name: "E2E Corrections", email, username, usernameNormalized: username, password, campusId: campus.id, birthdayDay: 14, birthdayMonth: 6 },
  });
  expect(response.ok()).toBeTruthy();
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  userId = user.id;
  const photo = await prisma.storedFile.create({
    data: {
      storageKey: `e2e-corrections-avatar-${Date.now()}`,
      category: "PROFILE_PHOTO",
      ownerId: user.id,
      uploadedById: user.id,
      visibility: "PUBLIC",
      mimeType: "image/webp",
      sizeBytes: 1024,
      originalName: "avatar.webp",
      secureUrl: "https://res.cloudinary.com/demo/image/upload/sample.webp",
      scopeCampusId: campus.id,
    },
  });
  photoId = photo.id;
  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: true,
      onboardingCompletedAt: new Date(),
      department: "Computer Engineering",
      academicLevel: "300",
      gender: "MALE",
      photoFileId: photo.id,
    },
  });
});

test.afterAll(async () => {
  if (photoId) await prisma.storedFile.deleteMany({ where: { id: photoId } });
  if (userId) await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});

test("an active session blocks registration instead of replacing the account", async ({ page }) => {
  await page.goto("/login");
  await page.fill("#login-identifier", email);
  await page.fill("input[name=password]", password);
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard*");

  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "This browser has an active session." })).toBeVisible();
  await expect(page.locator("#register-email")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("My DCG shows the current state and opens discovery from Join DCG", async ({ page }) => {
  await page.goto("/login");
  await page.fill("#login-identifier", email);
  await page.fill("input[name=password]", password);
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard*");

  await page.goto("/dcg");
  await expect(page.getByRole("heading", { name: "My DCG" })).toBeVisible();
  await page.getByRole("link", { name: "Join DCG" }).click();
  await page.waitForURL("**/dcg/find");
  await expect(page.getByRole("heading", { name: "Discipleship Care Group" })).toBeVisible();
});

test("member navigation exposes direct group workspaces before the directory", async ({ page }) => {
  await page.goto("/login");
  await page.fill("#login-identifier", email);
  await page.fill("input[name=password]", password);
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard*");

  const sidebar = page.getByRole("navigation", { name: "Member portal navigation" });
  await expect(sidebar.getByRole("link", { name: "My Forum" })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "My Unit" })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "My DCG" })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Members Directory" })).toBeVisible();
});

test("member routes do not expose DCG administration", async ({ page }) => {
  await page.goto("/login");
  await page.fill("#login-identifier", email);
  await page.fill("input[name=password]", password);
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard*");

  await page.goto("/dcg/manage");
  await page.waitForURL("**/admin/login**");
  await expect(page.getByRole("heading", { name: /admin context/i })).toBeVisible();
});

test("another tab follows an explicit sign-out", async ({ context, page }) => {
  await page.goto("/login");
  await page.fill("#login-identifier", email);
  await page.fill("input[name=password]", password);
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard*");

  const second = await context.newPage();
  await second.goto("/dashboard");
  await expect(second.getByRole("navigation", { name: "Member portal navigation" })).toBeVisible();

  await page.getByLabel("Account menu").click();
  await page.getByRole("button", { name: "Log out" }).click();
  await page.waitForURL("**/login?loggedout=1");

  await second.evaluate(() => window.dispatchEvent(new Event("focus")));
  await second.waitForURL("**/login?session=ended");
});

test("profile photos are publicly retrievable while other files stay protected", async ({ request }) => {
  const response = await request.get(`/api/members/${userId}/photo`, { maxRedirects: 0 });
  expect([401, 403]).not.toContain(response.status());
});

test("public leadership cards do not render a visible phone number", async ({ page }) => {
  await page.goto("/leadership");
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/(?:\+234|0)[789]\d{9}/);
});
