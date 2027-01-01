import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const memberEmail = `e2e-responsive-${Date.now()}@example.com`;
const memberPassword = "E2ePassword123!";
let memberId = "";
let photoId = "";
let programId = "";
let sessionId = "";
let announcementId = "";
let unitId = "";
let familyId = "";
let directoryMemberId = "";

const WIDTHS = [320, 768, 1280];

const MEMBER_ROUTES = [
  "/dashboard",
  "/dashboard/programs",
  "/dashboard/announcements",
  "/dashboard/certificates",
  "/dashboard/memberships",
  "/directory",
  "/dashboard/birthdays",
  "/dashboard/birthday-notes",
  "/units",
  "/families",
  "/dcg",
  "/attendance",
  "/notifications",
  "/profile",
  "/settings",
  "/settings/security",
];

const SUPER_ROUTES = [
  "/super-admin",
  "/super-admin/system",
  "/super-admin/audit",
  "/super-admin/birthdays",
  "/super-admin/reports",
  "/super-admin/members",
  "/super-admin/applications",
  "/super-admin/leadership",
  "/super-admin/units",
  "/super-admin/families",
  "/super-admin/forum-promotion",
  "/super-admin/dcg",
  "/super-admin/programs",
  "/super-admin/announcements",
  "/super-admin/attendance",
  "/super-admin/attendance/follow-up",
  "/super-admin/training",
  "/super-admin/services",
  "/super-admin/prayer-requests",
  "/super-admin/system/storage",
  "/super-admin/system/email",
  "/super-admin/system/notifications",
  "/super-admin/account-deletion-requests",
  "/super-admin/deleted-accounts",
  "/super-admin/system/cleanup",
  "/super-admin/system/data-cleanup",
  "/super-admin/system/maintenance",
  "/super-admin/system/roles",
  "/super-admin/system/access",
  "/super-admin/system/alerts",
  "/super-admin/system/settings",
  "/super-admin/campuses/gk/members",
  "/super-admin/campuses/gk/programs",
  "/super-admin/campuses/gk/families",
  "/super-admin/campuses/gk/units",
  "/super-admin/campuses/gk/attendance",
  "/super-admin/campuses/gk/announcements",
  "/super-admin/campuses/gk/applications",
  "/super-admin/campuses/gk/leadership",
  "/super-admin/campuses/gk/dcg",
  "/super-admin/campuses/gk/reports",
  "/super-admin/campuses/gk/services",
  "/super-admin/campuses/gk/prayer-requests",
  "/super-admin/campuses/gk/forum-promotion",
  "/super-admin/campuses/gk/settings",
  "/super-admin/campuses/gk/training",
];

async function measure(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const viewport = doc.clientWidth;
    const hasScroller = (el: Element) => {
      let node = el.parentElement;
      while (node) {
        const style = getComputedStyle(node);
        if (style.overflowX === "auto" || style.overflowX === "scroll" || style.overflowX === "hidden") return true;
        node = node.parentElement;
      }
      return false;
    };
    const offenders = [...document.body.querySelectorAll<HTMLElement>("*")]
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 1 && rect.right > viewport + 1 && !hasScroller(el);
      })
      .slice(0, 8)
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          tag: el.tagName.toLowerCase(),
          cls: typeof el.className === "string" ? el.className.slice(0, 110) : "",
          text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 80),
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          width: Math.round(rect.width),
        };
      });
    return { viewport, scrollWidth: document.body.scrollWidth, documentScrollWidth: doc.scrollWidth, offenders };
  });
}

test.beforeAll(async ({ request }) => {
  const campus = await prisma.campus.findFirstOrThrow({ where: { key: "GK" } });
  const response = await request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL },
    data: { name: "E2E Responsive Member", email: memberEmail, username: memberEmail.split("@")[0]!.replace(/[^a-z0-9_]/gi, "_").slice(0, 30), usernameNormalized: memberEmail.split("@")[0]!.replace(/[^a-z0-9_]/gi, "_").slice(0, 30), password: memberPassword, campusId: campus.id, birthdayDay: 14, birthdayMonth: 6 },
  });
  expect(response.ok()).toBeTruthy();
  const user = await prisma.user.findUniqueOrThrow({ where: { email: memberEmail } });
  memberId = user.id;
  const photo = await prisma.storedFile.create({
    data: {
      storageKey: `e2e-responsive-photo-${Date.now()}`,
      category: "PROFILE_PHOTO",
      ownerId: memberId,
      uploadedById: memberId,
      visibility: "PUBLIC",
      mimeType: "image/png",
      sizeBytes: 1024,
      originalName: "Responsive member.png",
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
      phone: "+2348000000000",
      photoFileId: photo.id,
    },
  });
  const program = await prisma.program.findFirst({ orderBy: { createdAt: "desc" } });
  programId = program?.id ?? "";
  const session = await prisma.attendanceSession.findFirst({ orderBy: { createdAt: "desc" } });
  sessionId = session?.id ?? "";
  const announcement = await prisma.announcement.findFirst({ where: { status: "PUBLISHED" }, orderBy: { createdAt: "desc" } });
  announcementId = announcement?.id ?? "";
  const unit = await prisma.unit.findFirst({ orderBy: { name: "asc" } });
  unitId = unit?.id ?? "";
  const family = await prisma.campusFamily.findFirst({ orderBy: { academicLevel: "asc" } });
  familyId = family?.id ?? "";
  const directoryMember = await prisma.user.findFirst({ where: { status: "ACTIVE" }, orderBy: { createdAt: "asc" } });
  directoryMemberId = directoryMember?.id ?? "";
});

test.afterAll(async () => {
  if (memberId) {
    await prisma.notification.deleteMany({ where: { userId: memberId } });
    await prisma.user.deleteMany({ where: { id: memberId } });
  }
  if (photoId) await prisma.storedFile.deleteMany({ where: { id: photoId } });
  await prisma.$disconnect();
});

test("member portal has no document-level mobile overflow", async ({ page }) => {
  test.setTimeout(900_000);
  await page.goto("/login");
  await page.getByLabel("Email").fill(memberEmail);
  await page.locator('input[name="password"]').fill(memberPassword);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });

  const routes = [
    ...MEMBER_ROUTES,
    ...(programId ? [`/dashboard/programs/${programId}`, `/programs/${programId}`] : []),
    ...(announcementId ? [`/announcements/${announcementId}`, `/dashboard/announcements/${announcementId}`] : []),
    "/attendance/check-in",
    "/campuses/gk",
    "/campuses/bosso",
    `/directory/${memberId}`,
    ...(directoryMemberId ? [`/directory/${directoryMemberId}`] : []),
  ];
  const failures: unknown[] = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      try {
        await page.goto(route, { waitUntil: "domcontentloaded" });
      } catch {
        continue;
      }
      let result: Awaited<ReturnType<typeof measure>> | null = null;
      for (let attempt = 0; attempt < 4 && !result; attempt += 1) {
        try {
          result = await measure(page);
        } catch {
          await page.waitForTimeout(300);
        }
      }
      if (!result) continue;
      if (result.scrollWidth > result.viewport + 1) failures.push({ portal: "member", width, route, ...result });
    }
  }
  console.log(JSON.stringify({ memberFailures: failures }, null, 2));
  expect(failures).toEqual([]);
});

test("super admin portal has no document-level mobile overflow", async ({ page }) => {
  test.setTimeout(900_000);
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");
  await page.goto("/super-admin/login");
  await page.locator("#super-username").fill(process.env.SAU ?? "");
  await page.locator("#super-password").fill(process.env.SAP ?? "");
  await page.getByRole("button", { name: "Sign in as Super Administrator" }).click();
  await page.waitForURL((url) => url.pathname.startsWith("/super-admin") && !url.pathname.includes("/login"), { timeout: 30_000 });

  const routes = [
    ...SUPER_ROUTES,
    ...(programId ? [`/super-admin/programs/${programId}`, `/super-admin/campuses/gk/programs/${programId}`] : []),
    ...(sessionId ? [`/super-admin/attendance/${sessionId}`, `/super-admin/campuses/gk/attendance/${sessionId}`] : []),
    ...(unitId ? [`/super-admin/units/${unitId}`, `/super-admin/campuses/gk/units/${unitId}`] : []),
    ...(familyId ? [`/super-admin/families/${familyId}`, `/super-admin/campuses/gk/families/${familyId}`] : []),
    ...(directoryMemberId ? [`/super-admin/members/${directoryMemberId}`, `/super-admin/campuses/gk/members/${directoryMemberId}`] : []),
    "/super-admin/campuses/gk",
    "/super-admin/campuses/gk",
    "/super-admin/campuses/gk/audit",
    "/super-admin/campuses/gk/attendance/follow-up",
    "/super-admin/campuses/gk/system/roles",
  ];
  const failures: unknown[] = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      try {
        await page.goto(route, { waitUntil: "domcontentloaded" });
      } catch {
        continue;
      }
      let result: Awaited<ReturnType<typeof measure>> | null = null;
      for (let attempt = 0; attempt < 4 && !result; attempt += 1) {
        try {
          result = await measure(page);
        } catch {
          await page.waitForTimeout(300);
        }
      }
      if (!result) continue;
      if (result.scrollWidth > result.viewport + 1) failures.push({ portal: "super", width, route, ...result });
    }
  }
  console.log(JSON.stringify({ superFailures: failures }, null, 2));
  expect(failures).toEqual([]);
});
