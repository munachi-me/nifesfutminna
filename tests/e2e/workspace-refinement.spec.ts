import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const memberEmail = `e2e-refine-${Date.now()}@example.com`;
const memberPassword = "E2ePassword123!";
const councilEmail = `e2e-council-${Date.now()}@example.com`;
const attendeeEmail = `e2e-attendee-${Date.now()}@example.com`;
const manualAttendeeEmail = `e2e-manual-${Date.now()}@example.com`;

let memberId = "";
let unitId = "";
let councilUserId = "";
let programId = "";
let memberAnnouncementId = "";
let publicAnnouncementId = "";
let leadershipAssignmentId = "";
let attendanceProgramId = "";
let attendanceSessionId = "";
let attendanceToken = "";
let attendeeId = "";
let manualAttendeeId = "";
let manualAttendeeName = "";
const fileIds: string[] = [];
const usernameFor = (value: string) => value.split("@")[0]!.replace(/[^a-z0-9_]/gi, "_").slice(0, 30);

test.describe.configure({ mode: "serial", timeout: 120_000 });

test.beforeAll(async ({ request }) => {
  const campus = await prisma.campus.findFirstOrThrow({ where: { key: "GK" } });
  const response = await request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL },
    data: { name: "E2E Refinement Member", email: memberEmail, username: usernameFor(memberEmail), usernameNormalized: usernameFor(memberEmail), password: memberPassword, campusId: campus.id, birthdayDay: 14, birthdayMonth: 6 },
  });
  expect(response.ok()).toBeTruthy();

  const user = await prisma.user.findUniqueOrThrow({ where: { email: memberEmail } });
  memberId = user.id;
  const unit = await prisma.unit.create({
    data: {
      campusId: campus.id,
      key: `E2E_PRAYER_${Date.now()}`,
      name: "E2E Prayer",
      headDesignation: "Prayer Cord",
    },
  });
  unitId = unit.id;
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "UNIT_HEAD" } });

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
    },
  });
  const profilePhoto = await prisma.storedFile.create({
    data: {
      storageKey: `e2e-refine-profile-${Date.now()}`,
      category: "PROFILE_PHOTO",
      ownerId: memberId,
      uploadedById: memberId,
      visibility: "PUBLIC",
      mimeType: "image/png",
      sizeBytes: 2048,
      originalName: "E2E profile.png",
      secureUrl: `${baseURL}/nifes-logo.png`,
      resourceType: "image",
      format: "png",
      scopeCampusId: campus.id,
    },
  });
  fileIds.push(profilePhoto.id);
  await prisma.user.update({ where: { id: memberId }, data: { photoFileId: profilePhoto.id } });

  await prisma.unitMembership.create({ data: { unitId: unit.id, userId: memberId, role: "HEAD", status: "ACTIVE" } });
  const family = await prisma.campusFamily.findFirstOrThrow({ where: { campusId: campus.id, academicLevel: "400" } });
  await prisma.familyMembership.create({ data: { familyId: family.id, userId: memberId, status: "ACTIVE" } });
  for (const [email, name] of [[attendeeEmail, "E2E Attendance Member"], [manualAttendeeEmail, "E2E Manual Attendance Member"]] as const) {
    const signup = await request.post("/api/auth/sign-up/email", {
      headers: { origin: baseURL },
      data: { name, email, username: usernameFor(email), usernameNormalized: usernameFor(email), password: memberPassword, campusId: campus.id, birthdayDay: 14, birthdayMonth: 6 },
    });
    expect(signup.ok()).toBeTruthy();
    const attendee = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.user.update({
      where: { id: attendee.id },
      data: {
        emailVerified: true,
        onboardingCompletedAt: new Date(),
        campusId: campus.id,
        department: "Computer Engineering",
        academicLevel: "400",
        gender: "MALE",
        phone: "+2348000000000",
      },
    });
    const attendeePhoto = await prisma.storedFile.create({
      data: {
        storageKey: `e2e-attendee-photo-${attendee.id}`,
        category: "PROFILE_PHOTO",
        ownerId: attendee.id,
        uploadedById: attendee.id,
        visibility: "PUBLIC",
        mimeType: "image/png",
        sizeBytes: 2048,
        originalName: `${name}.png`,
        secureUrl: `${baseURL}/nifes-logo.png`,
        resourceType: "image",
        format: "png",
        scopeCampusId: campus.id,
      },
    });
    fileIds.push(attendeePhoto.id);
    await prisma.user.update({ where: { id: attendee.id }, data: { photoFileId: attendeePhoto.id } });
    await prisma.unitMembership.create({ data: { unitId: unit.id, userId: attendee.id, status: "ACTIVE" } });
    if (email === attendeeEmail) attendeeId = attendee.id;
    if (email === manualAttendeeEmail) {
      manualAttendeeId = attendee.id;
      manualAttendeeName = name;
    }
  }
  const now = Date.now();
  const attendanceProgram = await prisma.program.create({
    data: {
      title: "E2E attendance program",
      scope: "UNIT",
      unitId: unit.id,
      status: "SCHEDULED",
      startsAt: new Date(now - 60 * 60 * 1000),
      endsAt: new Date(now + 60 * 60 * 1000),
      createdById: memberId,
    },
  });
  attendanceProgramId = attendanceProgram.id;
  attendanceToken = `e2e-attendance-${now}`;
  const attendanceSession = await prisma.attendanceSession.create({
    data: {
      programId: attendanceProgram.id,
      status: "OPEN",
      windowStart: new Date(now - 60 * 60 * 1000),
      windowEnd: new Date(now + 60 * 60 * 1000),
      qrToken: { create: { token: attendanceToken } },
    },
  });
  attendanceSessionId = attendanceSession.id;
  await prisma.roleAssignment.create({
    data: {
      userId: memberId,
      roleId: role.id,
      scopeType: "UNIT",
      campusId: campus.id,
      unitId: unit.id,
    },
  });

  const program = await prisma.program.create({
    data: {
      title: "E2E public program",
      description: "<p>An evening of teaching, prayer and fellowship.</p>",
      scope: "CAMPUS",
      campusId: campus.id,
      status: "SCHEDULED",
      startsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      venue: "Chapel of Grace, GK Campus",
      visibility: "PUBLIC",
      createdById: memberId,
    },
  });
  programId = program.id;

  const memberAnnouncement = await prisma.announcement.create({
    data: {
      title: "E2E member announcement",
      body: "<p>Please read the attached brief before the meeting.</p>",
      audience: "CAMPUS",
      campusId: campus.id,
      status: "PUBLISHED",
      isPinned: true,
      createdById: memberId,
    },
  });
  memberAnnouncementId = memberAnnouncement.id;

  const publicAnnouncement = await prisma.announcement.create({
    data: {
      title: "E2E public announcement",
      body: "<p>A public update with an image and a document.</p>",
      audience: "PUBLIC",
      campusId: campus.id,
      status: "PUBLISHED",
      isPinned: true,
      createdById: memberId,
    },
  });
  publicAnnouncementId = publicAnnouncement.id;

  const image = await prisma.storedFile.create({
    data: {
      storageKey: `e2e-refine-program-image-${Date.now()}`,
      category: "PROGRAM_ATTACHMENT",
      ownerId: memberId,
      uploadedById: memberId,
      visibility: "PUBLIC",
      mimeType: "image/png",
      sizeBytes: 2048,
      originalName: "E2E program image.png",
      secureUrl: `${baseURL}/nifes-logo.png`,
      resourceType: "image",
      format: "png",
      scopeCampusId: campus.id,
      programId,
    },
  });
  const pdf = await prisma.storedFile.create({
    data: {
      storageKey: `e2e-refine-program-pdf-${Date.now()}`,
      category: "PROGRAM_ATTACHMENT",
      ownerId: memberId,
      uploadedById: memberId,
      visibility: "PUBLIC",
      mimeType: "application/pdf",
      sizeBytes: 4096,
      originalName: "E2E program brief.pdf",
      secureUrl: `${baseURL}/nifes-logo.png`,
      resourceType: "raw",
      format: "pdf",
      scopeCampusId: campus.id,
      programId,
    },
  });
  const memberImage = await prisma.storedFile.create({
    data: {
      storageKey: `e2e-refine-member-image-${Date.now()}`,
      category: "ANNOUNCEMENT_ATTACHMENT",
      ownerId: memberId,
      uploadedById: memberId,
      visibility: "PUBLIC",
      mimeType: "image/png",
      sizeBytes: 2048,
      originalName: "E2E member image.png",
      secureUrl: `${baseURL}/nifes-logo.png`,
      resourceType: "image",
      format: "png",
      scopeCampusId: campus.id,
      announcementId: memberAnnouncementId,
    },
  });
  const memberPdf = await prisma.storedFile.create({
    data: {
      storageKey: `e2e-refine-member-pdf-${Date.now()}`,
      category: "ANNOUNCEMENT_ATTACHMENT",
      ownerId: memberId,
      uploadedById: memberId,
      visibility: "PUBLIC",
      mimeType: "application/pdf",
      sizeBytes: 4096,
      originalName: "E2E member brief.pdf",
      secureUrl: `${baseURL}/nifes-logo.png`,
      resourceType: "raw",
      format: "pdf",
      scopeCampusId: campus.id,
      announcementId: memberAnnouncementId,
    },
  });
  const publicImage = await prisma.storedFile.create({
    data: {
      storageKey: `e2e-refine-public-image-${Date.now()}`,
      category: "ANNOUNCEMENT_ATTACHMENT",
      ownerId: memberId,
      uploadedById: memberId,
      visibility: "PUBLIC",
      mimeType: "image/png",
      sizeBytes: 2048,
      originalName: "E2E public image.png",
      secureUrl: `${baseURL}/nifes-logo.png`,
      resourceType: "image",
      format: "png",
      scopeCampusId: campus.id,
      announcementId: publicAnnouncementId,
    },
  });
  fileIds.push(image.id, pdf.id, memberImage.id, memberPdf.id, publicImage.id);

  const councilUser = await prisma.user.create({
    data: {
      name: "E2E Council Leader",
      email: councilEmail,
      emailVerified: true,
      onboardingCompletedAt: new Date(),
      campusId: campus.id,
      department: "Electrical Engineering",
      academicLevel: "500",
      gender: "FEMALE",
      phone: "+2348111111111",
    },
  });
  councilUserId = councilUser.id;
  const position = await prisma.campusLeadershipPosition.findFirstOrThrow({
    where: { campusId: campus.id, isActive: true, assignments: { none: { effectiveUntil: null } } },
    orderBy: { sortOrder: "asc" },
  });
  const assignment = await prisma.leadershipAssignment.create({
    data: { positionId: position.id, userId: councilUserId },
  });
  leadershipAssignmentId = assignment.id;
});

test.afterAll(async () => {
  await prisma.storedFile.deleteMany({ where: { id: { in: fileIds } } });
  await prisma.announcement.deleteMany({ where: { id: { in: [memberAnnouncementId, publicAnnouncementId] } } });
  await prisma.attendanceSession.deleteMany({ where: { id: attendanceSessionId } });
  await prisma.program.deleteMany({ where: { id: { in: [programId, attendanceProgramId] } } });
  await prisma.leadershipAssignment.deleteMany({ where: { id: leadershipAssignmentId } });
  await prisma.user.deleteMany({ where: { id: { in: [memberId, councilUserId, attendeeId, manualAttendeeId] } } });
  if (unitId) await prisma.unit.deleteMany({ where: { id: unitId } });
  await prisma.$disconnect();
});

async function loginAs(page: import("@playwright/test").Page, email: string) {
  await page.goto("/login");
  await page.fill("#login-identifier", email);
  await page.fill("input[name=password]", memberPassword);
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard*");
}

async function loginAsMember(page: import("@playwright/test").Page) {
  await loginAs(page, memberEmail);
}

async function expectCompactRow(row: import("@playwright/test").Locator) {
  await expect(async () => {
    await row.scrollIntoViewIfNeeded();
    const height = await row.evaluate((element) => element.getBoundingClientRect().height);
    expect(height).toBeGreaterThan(0);
    expect(height).toBeLessThan(80);
  }).toPass({ timeout: 20_000 });
}

test("authentication uses a focused split layout", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator('main[data-auth-layout="split"]')).toBeVisible();
  await expect(page.locator(".auth-form")).toBeVisible();
  await expect(page.getByRole("button", { name: "Show password" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to site" })).toBeVisible();
});

test("member portal separates its identity, shows compact updates and profile cards", async ({ page }) => {
  test.setTimeout(90_000);
  await loginAsMember(page);

  await expect(page.locator('[data-workspace="member"]')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".app-theme--member")).toBeVisible();
  await expect(page.getByText("Attendance rate", { exact: true })).toHaveCount(1);
  await expect(page.getByText(/eligible session/i)).toHaveCount(0);
  await expect(page.locator("[data-attendance-percentage]")).toHaveCount(0);

  await page.goto("/dashboard/announcements");
  const update = page.getByRole("link", { name: "Open announcement: E2E member announcement" }).first();
  await expect(update).toBeVisible();
  await update.evaluate((element) => (element as HTMLAnchorElement).click());
  await expect(page).toHaveURL(new RegExp(`/dashboard/announcements/${memberAnnouncementId}$`), { timeout: 20_000 });
  await expect(page.getByRole("link", { name: "Open image E2E member image.png" })).toBeVisible();
  await expect(page.getByText("E2E member brief.pdf")).toBeVisible();

  await page.goto("/units");
  await expect(page.locator('[data-person-row="directory"]').first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Grid view" })).toHaveCount(0);
  await expect(page.getByText("You", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Join a Unit" }).click();
  await expect(page.getByRole("dialog", { name: "Join a unit" })).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Apply" }).first()).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close dialog" }).click();

  await page.goto("/directory?q=E2E");
  // Grid cards are the default; the list remains an explicit choice.
  await expect(page.locator('[data-inventory-grid="grid"]')).toBeVisible();
  await expect(page.getByRole("link", { name: "Grid view" })).toHaveAttribute("aria-current", "page");
  const listView = page.getByRole("link", { name: "List view" });
  await expect(listView).toHaveAttribute("href", /view=list/);
  await listView.click();
  await expect(page).toHaveURL(/view=list/);
  await expect(page).toHaveURL(/q=E2E/);
  await expect(page.locator("table.app-table").first()).toBeVisible();
  await expect(page.locator('[data-inventory-grid="grid"]')).toHaveCount(0);

  await page.goto("/dashboard/programs");
  const programCard = page.locator("article", {
    has: page.locator(`a[href="/dashboard/programs/${programId}"]`),
  });
  await expect(programCard).toBeVisible();
  await expect(programCard.getByRole("link", { name: "Open image E2E program image.png" }).first()).toBeVisible();
  await programCard.getByRole("link", { name: "View details" }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/programs/${programId}$`), { timeout: 30_000 });
  await expect(page.getByRole("link", { name: "Open image E2E program image.png" }).first()).toBeVisible();
  await expect(page.getByText("E2E program brief.pdf").first()).toBeVisible();
});

test("membership inventory uses a compact responsive grid and profile card layout", async ({ page }) => {
  test.setTimeout(90_000);
  await loginAsMember(page);

  for (const [width, columns] of [[320, 2], [390, 2], [480, 2], [768, 4], [1280, 5]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/directory?view=grid");
    const grid = page.locator('[data-inventory-grid="grid"]');
    await expect(grid).toBeVisible();
    expect(await grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length)).toBe(columns);
    await expect(page.locator('[data-compact="true"]').first()).toBeVisible();
  }

  const firstCard = page.locator('[data-person-row="directory"]').first();
  const profileHref = await firstCard.getByRole("link", { name: /View member/i }).getAttribute("href");
  expect(profileHref).toMatch(/\/directory\/[^/]+$/);

  await page.goto(`/directory?q=${encodeURIComponent("E2E Refinement Member")}&view=grid`);
  const selfCard = page.locator('[data-person-row="directory"]').filter({ hasText: "E2E Refinement Member" }).first();
  await expect(selfCard).toBeVisible({ timeout: 20_000 });
  await expect(selfCard).toContainText(/GK/);
  await expect(selfCard).not.toContainText(/Campus/);
  await expect(selfCard).toContainText(/E2E Prayer/);
  await expect(selfCard).toContainText("Prayer Cord");
  await expect(selfCard.locator('a[aria-label^="Call "]')).toHaveCount(1);
  await expect(selfCard.getByText("+2348111111111")).toHaveCount(0);
  await expect(selfCard.locator('a[aria-label*="WhatsApp"]')).toHaveCount(1);
  const cardImageFrame = selfCard.locator("[data-profile-image]").first();
  await expect(cardImageFrame).toBeVisible();
  const cardImage = cardImageFrame.locator("img");
  if (await cardImage.count()) {
    await expect(cardImage).toBeVisible();
    await expect(cardImage).toHaveCSS("object-fit", "cover");
  } else {
    await expect(cardImageFrame.locator("span").first()).toBeVisible();
  }
  const cardImageBox = await cardImageFrame.boundingBox();
  expect(cardImageBox).not.toBeNull();
  expect(cardImageBox!.width / cardImageBox!.height).toBeGreaterThan(0.78);
  expect(cardImageBox!.width / cardImageBox!.height).toBeLessThan(0.82);
  const cardName = selfCard.locator("h3");
  expect(await cardName.evaluate((element) => getComputedStyle(element).whiteSpace)).toBe("nowrap");
  const cardMeta = selfCard.locator("p").first();
  expect(await cardMeta.evaluate((element) => getComputedStyle(element).whiteSpace)).toBe("nowrap");
  const cardText = await selfCard.innerText();
  expect(cardText).toMatch(/GK\s*•\s*Glory\s*•\s*E2E Prayer/i);
  expect(cardText).not.toMatch(/Campus|Department|Level|Attendance|%/);
  await expect(async () => {
    await selfCard.getByRole("link", { name: /View member/i }).click();
    await expect(page).toHaveURL(new RegExp(`/directory/${memberId}$`), { timeout: 5_000 });
  }).toPass({ timeout: 45_000 });

  await expect(page.locator("[data-profile-hero]")).toBeVisible();
  await expect(page.locator("[data-profile-cover]")).toBeVisible();
  await expect(page.locator("[data-profile-avatar]")).toBeVisible();
  await expect(page.locator("[data-profile-stats]")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("[data-attendance-percentage]")).toHaveCount(1);
  await expect(page.locator("[data-attendance-percentage]")).toContainText(/\d+%|N\/A/);
  await expect(page.locator("[data-attendance-history]")).toBeVisible();
  expect(await page.locator("[data-attendance-percentage]").innerText()).not.toMatch(/attended|eligible|absence|excus/i);
  const profileImageFrame = page.locator("[data-profile-avatar]");
  const profileImage = profileImageFrame.locator("img");
  if (await profileImage.count()) {
    await expect(profileImage).toBeVisible();
  } else {
    await expect(profileImageFrame.locator("span").first()).toBeVisible();
  }
  const profileImageBox = await profileImageFrame.boundingBox();
  expect(profileImageBox).not.toBeNull();
  expect(Math.abs(profileImageBox!.width - profileImageBox!.height)).toBeLessThanOrEqual(1);
});

test("mobile More filters opens as a usable sheet and applies and clears filters", async ({ page }) => {
  test.setTimeout(90_000);
  await loginAsMember(page);
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto("/directory?view=grid");

  const trigger = page.locator("summary.app-filter-trigger").filter({ hasText: "More filters" });
  await trigger.click();
  const panel = page.locator("[data-filter-panel]");
  await expect(panel).toBeVisible();

  const panelBox = await panel.boundingBox();
  expect(panelBox).not.toBeNull();
  expect(panelBox!.height).toBeGreaterThan(300);
  expect(panelBox!.width).toBeGreaterThan(350);
  await expect(panel.getByRole("button", { name: "Close filters" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Apply filters" })).toBeVisible();
  await expect(panel.getByRole("link", { name: "Clear filters" })).toBeVisible();
  const body = panel.locator("[data-filter-panel-body]");
  expect(await body.evaluate((element) => getComputedStyle(element).overflowY)).toBe("auto");
  await expect(panel.locator('select[name="family"]')).toBeVisible();
  await expect(panel.locator('select[name="classification"]')).toBeVisible();
  await expect(panel.locator('select[name="unit"]')).toBeVisible();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

  await panel.locator('select[name="unit"]').selectOption(unitId);
  await panel.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(new RegExp(`unit=${unitId}`));
  await expect(page.locator(".app-filter-count")).toHaveText("1");

  await trigger.click();
  const clear = page.locator("[data-filter-panel]").getByRole("link", { name: "Clear filters" });
  await expect(clear).toBeVisible();
  await clear.click();
  await expect(page).not.toHaveURL(new RegExp(`unit=${unitId}`));

  await trigger.click();
  await expect(page.locator("[data-filter-panel]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-filter-panel]")).toBeHidden();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/directory?view=grid");
  await trigger.click();
  const desktopPanel = page.locator("[data-filter-panel]");
  await expect(desktopPanel).toBeVisible();
  expect(await desktopPanel.evaluate((element) => getComputedStyle(element).position)).toBe("absolute");
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  const desktopBox = await desktopPanel.boundingBox();
  expect(desktopBox).not.toBeNull();
  expect(desktopBox!.height).toBeLessThan(900);
});

test("profile cards navigate as a whole and keep Exco contacts independent", async ({ page }) => {
  test.setTimeout(90_000);
  await loginAsMember(page);
  await page.goto(`/directory?q=${encodeURIComponent("E2E Refinement Member")}&view=grid`);

  const card = page.locator('[data-person-row="directory"]').filter({ hasText: "E2E Refinement Member" }).first();
  await expect(card).toBeVisible({ timeout: 20_000 });
  const cardLink = card.locator("[data-card-link]");
  const call = card.locator('a[aria-label^="Call "]');
  const whatsapp = card.locator('a[aria-label*="WhatsApp"]');
  await expect(cardLink).toHaveAttribute("href", `/directory/${memberId}`);
  await expect(cardLink).toHaveAttribute("aria-label", /View member profile for/i);
  await expect(card.getByRole("link", { name: /View member profile for/i })).toHaveCount(1);
  await expect(call).toHaveAttribute("href", /^tel:/);
  await expect(whatsapp).toHaveAttribute("href", /^https:\/\/wa\.me\//);
  await expect(card.locator('a[href^="mailto:"]')).toHaveCount(0);

  await page.evaluate(() => {
    const profileCard = document.querySelector('[data-person-row="directory"]');
    const overlay = profileCard?.querySelector("[data-card-link]");
    overlay?.addEventListener("click", () => {
      (window as Window & { __cardNavigationCount?: number }).__cardNavigationCount =
        ((window as Window & { __cardNavigationCount?: number }).__cardNavigationCount ?? 0) + 1;
    });
  });
  await call.evaluate((element) => {
    element.addEventListener("click", (event) => event.preventDefault(), { once: true });
    (element as HTMLAnchorElement).click();
  });
  expect(await page.evaluate(() => (window as Window & { __cardNavigationCount?: number }).__cardNavigationCount ?? 0)).toBe(0);
  await expect(page).toHaveURL(/\/directory\?q=/);

  await card.click();
  await expect(page).toHaveURL(new RegExp(`/directory/${memberId}$`), { timeout: 15_000 });

  await page.goto(`/directory?q=${encodeURIComponent("E2E Attendance Member")}&view=grid`);
  const ordinary = page.locator('[data-person-row="directory"]').filter({ hasText: "E2E Attendance Member" }).first();
  await expect(ordinary).toBeVisible({ timeout: 20_000 });
  await expect(ordinary.locator('a[aria-label^="Call "]')).toHaveCount(0);
  await expect(ordinary.locator('a[aria-label*="WhatsApp"]')).toHaveCount(0);
});

test("member birthday cards use the portrait card, metadata and whole-card navigation", async ({ page }) => {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "numeric" })
    .formatToParts(new Date());
  const day = Number(parts.find((part) => part.type === "day")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  await prisma.user.update({ where: { id: memberId }, data: { birthdayDay: day, birthdayMonth: month, birthdayVisible: true } });

  await loginAsMember(page);
  await page.goto("/dashboard/birthdays");
  const card = page.locator('[data-person-row="birthday"]').filter({ hasText: "E2E Refinement Member" }).first();
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card).toContainText(/GK\s*•\s*Glory\s*•\s*E2E Prayer/i);
  await expect(card).not.toContainText(/Campus/);
  await expect(card.locator("[data-card-link]")).toHaveAttribute("href", "/profile");
  await expect(card.getByRole("link", { name: /View member profile for/i })).toHaveCount(1);
  const imageBox = await card.locator("[data-profile-image]").first().boundingBox();
  expect(imageBox).not.toBeNull();
  expect(imageBox!.width / imageBox!.height).toBeGreaterThan(0.78);
  expect(imageBox!.width / imageBox!.height).toBeLessThan(0.82);
});

test("public leadership cards keep a two-column phone grid and 4:5 portrait photographs", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/leadership");
  const grid = page.locator('[role="tabpanel"] .grid').first();
  await expect(grid).toBeVisible();
  expect(await grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").filter(Boolean).length)).toBe(2);
  const imageBox = await page.locator('[data-person-row="leadership"] [data-profile-image]').first().boundingBox();
  expect(imageBox).not.toBeNull();
  expect(imageBox!.width / imageBox!.height).toBeGreaterThan(0.78);
  expect(imageBox!.width / imageBox!.height).toBeLessThan(0.82);
});

test("member header, sidebar identity and filter toolbar use the compact presentation", async ({ page }) => {
  test.setTimeout(90_000);
  await loginAsMember(page);

  const account = page.locator('summary[aria-label="Account menu"]');
  await expect(account).toBeVisible();
  await expect(account).not.toContainText("E2E Refinement Member");
  await expect(account.locator("img")).toHaveCount(1);

  const sidebarIdentity = page.locator('#app-navigation a[href="/profile"]');
  await expect(sidebarIdentity).toBeVisible();
  await expect(sidebarIdentity).toContainText("E2E Refinement Member");
  await expect(sidebarIdentity).toContainText("@");

  await page.goto("/directory?q=E2E");
  const filterBar = page.locator("form.app-filter-bar").first();
  await expect(filterBar).toBeVisible();
  await expect(filterBar.getByRole("button", { name: "Apply filters" })).toBeVisible();
  await expect(filterBar.locator("details.app-filter-popover").getByRole("button", { name: "Apply filters" })).toHaveCount(0);

  const viewGroup = page.getByRole("group", { name: "Membership inventory view" });
  await expect(viewGroup).toBeVisible();
  expect(await viewGroup.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  expect(await viewGroup.evaluate((element) => getComputedStyle(element).borderTopWidth)).toBe("0px");
  await expect(page.getByRole("link", { name: "Grid view" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "List view" })).not.toHaveAttribute("aria-current", "page");
});

test("member attendance is a dashboard and DCG resolves without a false empty state", async ({ page }) => {
  test.setTimeout(90_000);
  await loginAsMember(page);

  await page.goto("/attendance");
  await expect(page.getByText("Attendance rate", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Services attended", { exact: true })).toBeVisible();
  await expect(page.getByText("Services missed", { exact: true })).toBeVisible();
  await expect(page.getByText("Upcoming sessions", { exact: true })).toBeVisible();

  await page.goto("/dcg");
  await expect(page.getByText(/Loading your DCG workspace/)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Discipleship Care Group|My DCG/ })).toBeVisible({ timeout: 20_000 });
});

test("member tables use the requested column order and percentage-only attendance", async ({ page }) => {
  test.setTimeout(90_000);
  await loginAsMember(page);

  await page.goto("/directory?view=list");
  const directoryHeaders = await page.locator("table.app-table thead th").allTextContents();
  expect(directoryHeaders.map((header) => header.trim()).filter(Boolean)).toEqual([
    "Name", "Level", "Forum", "Unit", "Position", "Campus", "Department", "Actions",
  ]);

  await page.locator('summary[aria-label="Workspace switcher"]').click();
  await page.getByRole("button", { name: /Prayer Cord GK — E2E Prayer/ }).click();
  await page.waitForURL(/\/admin\/units\//, { timeout: 20_000 });
  await page.goto("/admin/members");

  const headers = await page.locator("table.app-table thead th").allTextContents();
  expect(headers.map((header) => header.replace(/[↑↓↕]/g, "").trim()).filter(Boolean)).toEqual([
    "Member", "Email", "Phone number", "Position", "Campus", "Forum", "Unit", "Attendance", "Level", "Department", "Actions",
  ]);

  const attendanceCells = page.locator("table.app-table tbody tr td").filter({ has: page.locator('[title*="eligible" i]') });
  await expect(attendanceCells.first()).toBeVisible();
  const values = await attendanceCells.allTextContents();
  expect(values.length).toBeGreaterThan(0);
  for (const value of values) expect(value.trim()).toMatch(/^(\d+%|N\/A)$/);
  await expect(attendanceCells.first().locator("[title]")).toHaveAttribute("title", /eligible/i);
});

test("member self check-in records attendance from the member portal", async ({ page }) => {
  test.setTimeout(60_000);
  await loginAs(page, attendeeEmail);
  await page.goto("/attendance");
  await page.locator('button[data-hydrated="true"]', { hasText: "Check in" }).waitFor();
  await page.fill('input[name="token"]', attendanceToken);
  await page.getByRole("button", { name: "Check in" }).click();
  await page.waitForURL(/\/attendance\/check-in\?checkedin=1$/, { timeout: 45_000 });
  await expect(page.getByText("Check-in complete. Your attendance has been recorded.")).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => prisma.attendanceRecord.count({ where: { sessionId: attendanceSessionId, userId: attendeeId } })).toBe(1);
});

test("unit administration can mark attendance manually after the member portal", async ({ page }) => {
  test.setTimeout(60_000);
  await loginAsMember(page);
  await page.locator('summary[aria-label="Workspace switcher"]').click();
  await page.getByRole("button", { name: /Prayer Cord GK — E2E Prayer/ }).click();
  await page.waitForURL(/\/admin\/units\//);

  await page.goto(`/admin/attendance/${attendanceSessionId}`);
  await page.locator('select[name="userId"]').selectOption({ label: manualAttendeeName });
  const manualForm = page.locator("form").filter({ has: page.locator('select[name="userId"]') });
  await manualForm.getByRole("button", { name: "Mark present" }).and(page.locator('button[data-hydrated="true"]')).waitFor();
  await manualForm.getByRole("button", { name: "Mark present" }).click();
  await expect(page.getByText("Attendance marked.")).toBeVisible({ timeout: 45_000 });
  await expect.poll(() => prisma.attendanceRecord.count({ where: { sessionId: attendanceSessionId, userId: manualAttendeeId } })).toBe(1);
});

test("program composer previews the actual form state before publishing", async ({ page }) => {
  await loginAsMember(page);
  await page.locator('summary[aria-label="Workspace switcher"]').click();
  await page.getByRole("button", { name: /Prayer Cord GK — E2E Prayer/ }).click();
  await page.waitForURL(/\/admin\/units\//);

  await page.goto("/admin/programs");
  await page.getByRole("button", { name: "Create program", exact: true }).click();
  const preview = page.locator("#program-preview");
  await expect(preview).toBeVisible();
  await page.getByLabel("Program title").fill("E2E preview program");
  await page.getByRole("textbox", { name: "Program details" }).fill("Preview body for the E2E program.");
  await page.getByLabel("Venue").fill("Preview Hall");
  await expect(preview.getByText("E2E preview program").first()).toBeVisible();
  await expect(preview.getByText("Preview Hall")).toBeVisible();
  await expect(preview.getByText("Preview body for the E2E program.")).toBeVisible();
  await expect(preview.getByText("Untitled program")).toHaveCount(0);
  await expect(page.getByText("Unsaved changes")).toBeVisible();
});

test("program and attendance workspaces lead with media and show accurate KPI denominators", async ({ page }) => {
  test.setTimeout(90_000);
  await loginAsMember(page);
  await page.locator('summary[aria-label="Workspace switcher"]').click();
  await page.getByRole("button", { name: /Prayer Cord GK — E2E Prayer/ }).click();
  await page.waitForURL(/\/admin\/units\//);

  await page.goto(`/admin/programs/${attendanceProgramId}`);
  await expect(page.getByRole("heading", { level: 1, name: "E2E attendance program" })).toBeVisible();
  await expect(page.getByText("Eligible", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Pending", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Attendance sessions" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Attendance workspace" })).toBeVisible();

  await page.goto(`/admin/attendance/${attendanceSessionId}`);
  await expect(page.getByRole("heading", { name: "Attendance checking list" })).toBeVisible();
  await expect(page.getByText("E2E Attendance Member").first()).toBeVisible();
  await expect(page.getByText("E2E Manual Attendance Member").first()).toBeVisible();
  await expect(page.getByText("Static event QR code")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark present" }).first()).toBeVisible();
});

test("member can enter unit administration and return to the member portal", async ({ page }) => {
  await loginAsMember(page);

  await page.locator('summary[aria-label="Workspace switcher"]').click();
  await page.getByRole("button", { name: /Prayer Cord GK — E2E Prayer/ }).click();
  await page.waitForURL(/\/admin\/units\//);
  await expect(page.locator('[data-workspace="admin"]')).toBeVisible();
  await expect(page.locator(".app-theme--admin")).toBeVisible();
  await expect(page.getByText("Administration", { exact: true }).first()).toBeVisible();

  await page.locator('summary[aria-label="Workspace switcher"]').click();
  await page.getByRole("button", { name: "Member portal" }).click();
  await page.waitForURL("**/dashboard");
  await expect(page.locator('[data-workspace="member"]')).toBeVisible();
});

test("ordinary campus routes keep the campus segment through refresh", async ({ page }) => {
  await loginAsMember(page);

  await page.locator('summary[aria-label="Workspace switcher"]').click();
  await page.getByRole("button", { name: /Prayer Cord GK — E2E Prayer/ }).click();
  await page.waitForURL(/\/admin\/units\//);

  await page.goto("/admin/campuses/gk/units");
  await expect(page).toHaveURL(/\/admin\/campuses\/gk\/units$/);
  await expect(page.locator('[data-workspace="admin"]')).toBeVisible();
  await expect(page.getByRole("heading", { name: "Units" }).first()).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/\/admin\/campuses\/gk\/units$/);
  await expect(page.locator('[data-workspace="admin"]')).toBeVisible();
});

test("ordinary administration cannot enter Super Administrator routes", async ({ page }) => {
  await loginAsMember(page);

  await page.locator('summary[aria-label="Workspace switcher"]').click();
  await page.getByRole("button", { name: /Prayer Cord GK — E2E Prayer/ }).click();
  await page.waitForURL(/\/admin\/units\//);

  await page.goto("/super-admin");
  await expect(page).toHaveURL(/\/super-admin\/login$/, { timeout: 20_000 });

  await page.goto("/admin/system");
  await expect(page).toHaveURL(/\/admin$/, { timeout: 20_000 });
});

test("row action menu floats without shifting rows and closes accessibly", async ({ page }) => {
  await loginAsMember(page);
  await page.locator('summary[aria-label="Workspace switcher"]').click();
  await page.getByRole("button", { name: /Prayer Cord GK — E2E Prayer/ }).click();
  await page.waitForURL(/\/admin\/units\//);
  await page.goto("/admin/units");

  const table = page.locator("table.app-table").first();
  const trigger = table.getByRole("button", { name: /Actions for E2E Prayer/ }).first();
  await expect(trigger).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const beforeHeight = await table.evaluate((element) => element.getBoundingClientRect().height);
  expect(beforeHeight).toBeGreaterThan(0);
  await trigger.click();
  const menu = page.getByRole("menu", { name: /Actions for E2E Prayer/ }).first();
  await expect(menu).toBeVisible();
  expect(await menu.evaluate((element) => getComputedStyle(element).position)).toBe("absolute");
  const surface = await menu.evaluate((element) => {
    const style = getComputedStyle(element);
    return { background: style.backgroundColor, border: style.borderTopWidth, shadow: style.boxShadow };
  });
  const appBackground = await page.locator('[data-workspace="admin"]').evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(surface.background).not.toBe("rgba(0, 0, 0, 0)");
  expect(surface.background).not.toBe(appBackground);
  expect(surface.border).not.toBe("0px");
  expect(surface.shadow).not.toBe("none");
  const afterHeight = await table.evaluate((element) => element.getBoundingClientRect().height);
  expect(afterHeight).toBe(beforeHeight);

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(menu).toBeVisible();
  await page.locator("h1").first().click();
  await expect(menu).toBeHidden();

  await page.setViewportSize({ width: 375, height: 812 });
  const mobileBeforeHeight = await table.evaluate((element) => element.getBoundingClientRect().height);
  await trigger.click();
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(812);
  const mobileAfterHeight = await table.evaluate((element) => element.getBoundingClientRect().height);
  expect(mobileAfterHeight).toBe(mobileBeforeHeight);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("admin record lists use compact rows with floating actions", async ({ page }) => {
  await loginAsMember(page);
  await page.locator('summary[aria-label="Workspace switcher"]').click();
  await page.getByRole("button", { name: /Prayer Cord GK — E2E Prayer/ }).click();
  await page.waitForURL(/\/admin\/units\//);

  await page.goto("/admin/programs");
  const programRow = page.getByRole("row", { name: /E2E attendance program/ }).first();
  await expect(programRow).toBeVisible();
  await expectCompactRow(programRow);
  const programTrigger = programRow.getByRole("button", { name: /^Actions for / });
  await programTrigger.click();
  const programMenu = page.getByRole("menu", { name: /^Actions for / }).first();
  await expect(programMenu).toBeVisible();
  expect(await programMenu.evaluate((element) => getComputedStyle(element).position)).toBe("absolute");
  await expect(programMenu.getByRole("menuitem", { name: "Open program" }).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(programMenu).toBeHidden();

  await page.goto("/admin/attendance");
  const sessionRow = page.getByRole("row", { name: /E2E attendance program/ }).first();
  await expect(sessionRow).toBeVisible();
  await expectCompactRow(sessionRow);
  const sessionTrigger = sessionRow.getByRole("button", { name: /^Actions for / });
  await sessionTrigger.click();
  const sessionMenu = page.getByRole("menu", { name: /^Actions for / }).first();
  await expect(sessionMenu).toBeVisible();
  await expect(sessionMenu.getByRole("menuitem", { name: "Open register" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/admin/members");
  const memberRow = page.getByRole("row", { name: /E2E Attendance Member/ }).first();
  await expect(memberRow).toBeVisible();
  await expectCompactRow(memberRow);
  await expect(memberRow.getByRole("button", { name: /^Actions for / })).toBeVisible();
});

test("navigation highlights only the most specific route", async ({ page }) => {
  await loginAsMember(page);

  await page.goto("/dashboard/programs");
  const memberNav = page.getByRole("navigation", { name: "Member portal navigation" });
  const memberOverview = memberNav.getByRole("link", { name: "Overview", exact: true }).first();
  const programsLink = memberNav.getByRole("link", { name: "Programs", exact: true }).first();
  await expect(programsLink).toHaveAttribute("aria-current", "page");
  await expect(memberOverview).not.toHaveAttribute("aria-current", "page");
  expect(await memberNav.locator('a[aria-current="page"]').count()).toBe(1);

  await page.goto("/dashboard");
  await expect(memberOverview).toHaveAttribute("aria-current", "page");
  expect(await memberNav.locator('a[aria-current="page"]').count()).toBe(1);

  await page.goto(`/directory/${memberId}`);
  const directoryLink = memberNav.getByRole("link", { name: "Member Directory", exact: true }).first();
  await expect(directoryLink).toHaveAttribute("aria-current", "page");
  expect(await memberNav.locator('a[aria-current="page"]').count()).toBe(1);

  await page.locator('summary[aria-label="Workspace switcher"]').click();
  await page.getByRole("button", { name: /Prayer Cord GK — E2E Prayer/ }).click();
  await page.waitForURL(/\/admin\/units\//);

  await page.goto("/admin/units");
  const adminNav = page.getByRole("navigation", { name: "Administration navigation" });
  await expect(adminNav.getByRole("link", { name: "Units", exact: true }).first()).toHaveAttribute("aria-current", "page");
  expect(await adminNav.locator('a[aria-current="page"]').count()).toBe(1);

  await page.goto("/admin/units?view=active");
  await expect(adminNav.getByRole("link", { name: "Units", exact: true }).first()).toHaveAttribute("aria-current", "page");
  expect(await adminNav.locator('a[aria-current="page"]').count()).toBe(1);
});

test("member and admin layouts avoid page overflow at mobile, tablet and desktop widths", async ({ page }) => {
  test.setTimeout(90_000);
  await loginAsMember(page);
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/dashboard");
    await expect(page.locator('[data-workspace="member"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.goto("/directory");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/dashboard");
  await page.locator('summary[aria-label="Workspace switcher"]').click();
  await page.getByRole("button", { name: /Prayer Cord GK — E2E Prayer/ }).click();
  await page.waitForURL(/\/admin\/units\//, { timeout: 20_000 });
  const unitUrl = page.url();
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(unitUrl);
    await expect(page.locator('[data-workspace="admin"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.goto("/admin/units");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  }
});

test("public content cards show uploaded media and compact leadership profiles", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/announcements");
  await expect(page.getByRole("link", { name: "Read update" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Open image E2E public image.png" })).toBeVisible();
  await page.getByRole("link", { name: "Read update" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/announcements/${publicAnnouncementId}$`), { timeout: 20_000 });
  await expect(page.getByRole("link", { name: "Open image E2E public image.png" })).toBeVisible();

  await page.goto("/programs");
  const programCard = page.locator("article").filter({ hasText: "E2E public program" }).first();
  await expect(programCard.getByRole("link", { name: "View program" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open image E2E program image.png" }).first()).toBeVisible();
  await programCard.getByRole("link", { name: "View program" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "E2E public program" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("link", { name: "Open image E2E program image.png" }).first()).toBeVisible();

  await page.goto("/leadership");
  await expect(page.getByRole("tab", { name: "GK Campus" })).toHaveAttribute("aria-selected", "true");
  const profile = page.locator('[data-person-row="leadership"]').filter({ hasText: "E2E Council Leader" }).first();
  await expect(profile).toBeVisible();
  await expect(profile.locator("[data-card-link]")).toHaveAttribute("href", `/directory/${councilUserId}`);
  await expect(profile.locator('a[href^="tel:"]')).toHaveCount(1);
  await expect(profile.locator('a[href^="mailto:"]')).toHaveCount(0);
  await expect(profile.locator('a[href*="wa.me"]')).toHaveCount(1);
  const publicImageBox = await profile.locator("[data-profile-image]").first().boundingBox();
  expect(publicImageBox).not.toBeNull();
  expect(publicImageBox!.width / publicImageBox!.height).toBeGreaterThan(0.78);
  expect(publicImageBox!.width / publicImageBox!.height).toBeLessThan(0.82);
  await expect(profile.getByText("+2348111111111")).toHaveCount(0);
  await page.getByRole("tab", { name: "Bosso Campus" }).click();
  await expect(page.getByRole("tabpanel")).not.toContainText("E2E Council Leader");
});

test("administration surfaces uploaded media for content managers", async ({ page }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");

  await page.goto("/super-admin/login");
  await page.locator("#super-username").fill(process.env.SAU ?? "");
  await page.locator("#super-password").fill(process.env.SAP ?? "");
  await page.getByRole("button", { name: "Sign in as Super Administrator" }).click();
  await page.waitForURL((url) => url.pathname === "/super-admin" || url.pathname === "/super-admin/members" || url.pathname === "/super-admin/campuses/gk/members");

  await page.goto(`/super-admin/campuses/gk/programs/${programId}`);
  await expect(page.getByRole("link", { name: "Open image E2E program image.png" }).first()).toBeVisible();
  await expect(page.getByText("E2E program brief.pdf").first()).toBeVisible();

  await page.goto("/super-admin/campuses/gk/announcements");
  await expect(page.getByRole("link", { name: "Open image E2E member image.png" })).toBeVisible();
});


test("public executive cards expose contact actions without printing phone numbers", async ({ page }) => {
  await page.goto("/leadership");
  await expect(page.locator('a[href="tel:+2348111111111"]')).toHaveCount(1);
  await expect(page.getByText("+2348111111111")).toHaveCount(0);

  await page.goto("/campuses/gk");
  const campusCouncilCard = page.locator('[data-person-row]').filter({ hasText: "E2E Council Leader" }).first();
  await expect(campusCouncilCard.locator('a[href="tel:+2348111111111"]')).toHaveCount(1);
  await expect(campusCouncilCard.getByText("+2348111111111")).toHaveCount(0);

  await loginAsMember(page);
  await page.goto(`/directory/${councilUserId}`);
  await expect(page.getByText("+2348111111111").first()).toBeVisible();
  await expect(page.getByText(/Main House executive phone numbers are public/i).first()).toBeVisible();

  await page.goto(`/directory/${attendeeId}`);
  await expect(page.getByText("+2348111111111")).toHaveCount(0);
  await expect(page.getByText("+2348000000000")).toHaveCount(0);
  await expect(page.getByText(/Contact details, attendance records and administrative information are private/i)).toBeVisible();
});

test("campus navigation keeps the campus in the URL and preserves the section", async ({ page }) => {
  test.skip(!process.env.SAU || !process.env.SAP, "Super Administrator credentials are not configured.");
  await page.goto("/super-admin/login");
  await page.locator("#super-username").fill(process.env.SAU ?? "");
  await page.locator("#super-password").fill(process.env.SAP ?? "");
  await page.getByRole("button", { name: "Sign in as Super Administrator" }).click();
  await page.waitForURL((url) => url.pathname === "/super-admin" || url.pathname === "/super-admin/members" || url.pathname === "/super-admin/campuses/gk/members");
  await page.waitForLoadState("load");

  await page.goto("/super-admin/campuses/gk/members");
  await expect(page).toHaveURL(/\/super-admin\/campuses\/gk\/members$/);
  await expect(page.getByRole("tab", { name: "GK", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: "Bosso", exact: true })).toHaveAttribute("href", "/super-admin/campuses/bosso/members");
  await page.getByRole("tab", { name: "Bosso", exact: true }).click();
  await expect(page).toHaveURL(/\/super-admin\/campuses\/bosso\/members$/, { timeout: 15_000 });
  await page.waitForLoadState("load");
  await expect(page.getByRole("tab", { name: "Bosso", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page).not.toHaveURL(/[?&]campus=/);

  await page.goto("/super-admin/campuses/bosso/families");
  await page.waitForLoadState("load");
  await expect(page.getByRole("tab", { name: "GK", exact: true })).toBeVisible();
  await page.waitForTimeout(500);
  await page.getByRole("tab", { name: "GK", exact: true }).click();
  await expect(page).toHaveURL(/\/super-admin\/campuses\/gk\/families$/, { timeout: 15_000 });
});
