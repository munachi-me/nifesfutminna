import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";
import { isStorageConfigured } from "@/lib/storage";
import { todayInLagos } from "@/modules/birthdays/birthday.rules";
import { computeFlyerExpiry } from "@/modules/birthdays/birthday-flyer-retention";
import {
  claimBirthdayPopup,
  ensureBirthdayOccurrence,
  getAdminBirthdayManagementView,
  getBirthdayFlyerAccess,
  getOwnBirthdayCelebration,
  getPublicBirthdayView,
  publishBirthdayOccurrence,
  publishTodayBirthdays,
  setBirthdayPublication,
} from "@/modules/birthdays/birthday-celebration.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
// January is the only configured template, so February exercises the fallback.
const now = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 15, 10));
const today = todayInLagos(now);
const fallbackNow = new Date(Date.UTC(new Date().getUTCFullYear(), 1, 15, 10));

const cloudinaryKeys = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"] as const;
const savedCloudinary: Record<string, string | undefined> = {};

function actor(
  id: string,
  campusId: string,
  campusKey: "GK" | "BOSSO",
  assignments: Actor["assignments"],
): Actor {
  return { id, status: "ACTIVE", campusId, campusKey, assignments };
}

suite("birthday celebration publication and access", () => {
  const createdUserIds: string[] = [];
  let gkCampusId = "";
  let bossoCampusId = "";
  let publicUser: Awaited<ReturnType<typeof createUser>>;
  let hiddenUser: Awaited<ReturnType<typeof createUser>>;
  let optOutUser: Awaited<ReturnType<typeof createUser>>;
  let bossoUser: Awaited<ReturnType<typeof createUser>>;
  let adminUser: Awaited<ReturnType<typeof createUser>>;
  let fallbackUser: Awaited<ReturnType<typeof createUser>>;
  let memberActor: Actor;
  let otherMemberActor: Actor;
  let optOutActor: Actor;
  let adminActor: Actor;
  let fallbackActor: Actor;

  async function createUser(input: {
    name: string;
    email: string;
    campusId: string;
    gender: "MALE" | "FEMALE";
    day: number;
    month: number;
    visible?: boolean;
    public?: boolean;
  }) {
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        campusId: input.campusId,
        gender: input.gender,
        status: "ACTIVE",
        emailVerified: true,
        birthdayDay: input.day,
        birthdayMonth: input.month,
        birthdayVisible: input.visible ?? true,
        birthdayPublic: input.public ?? true,
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  beforeAll(async () => {
    for (const key of cloudinaryKeys) {
      savedCloudinary[key] = process.env[key];
      delete process.env[key];
    }
    expect(isStorageConfigured()).toBe(false);

    const [gk, bosso] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
    ]);
    gkCampusId = gk.id;
    bossoCampusId = bosso.id;

    [publicUser, hiddenUser, optOutUser, bossoUser, adminUser, fallbackUser] = await Promise.all([
      createUser({
        name: `QA Public Birthday ${suffix}`,
        email: `qa-public-birthday-${suffix}@example.com`,
        campusId: gkCampusId,
        gender: "MALE",
        day: today.day,
        month: today.month,
      }),
      createUser({
        name: `QA Hidden Birthday ${suffix}`,
        email: `qa-hidden-birthday-${suffix}@example.com`,
        campusId: gkCampusId,
        gender: "FEMALE",
        day: today.day,
        month: today.month,
        visible: false,
      }),
      createUser({
        name: `QA Opted Out Birthday ${suffix}`,
        email: `qa-optout-birthday-${suffix}@example.com`,
        campusId: gkCampusId,
        gender: "FEMALE",
        day: today.day,
        month: today.month,
        public: false,
      }),
      createUser({
        name: `QA Bosso Birthday ${suffix}`,
        email: `qa-bosso-birthday-${suffix}@example.com`,
        campusId: bossoCampusId,
        gender: "MALE",
        day: today.day,
        month: today.month,
      }),
      createUser({
        name: `QA Birthday Admin ${suffix}`,
        email: `qa-birthday-admin-${suffix}@example.com`,
        campusId: gkCampusId,
        gender: "MALE",
        day: 1,
        month: today.month === 1 ? 2 : 1,
      }),
      createUser({
        name: `QA Fallback Birthday ${suffix}`,
        email: `qa-fallback-birthday-${suffix}@example.com`,
        campusId: gkCampusId,
        gender: "FEMALE",
        day: 15,
        month: 2,
      }),
    ]);

    const managePermissions: PermissionKey[] = ["members:read", "birthdays:manage"];
    const assignments: Actor["assignments"] = [{
      roleId: `qa-role-${suffix}`,
      roleKey: "CAMPUS_PRESIDENT",
      scopeType: "CAMPUS",
      campusId: gkCampusId,
      permissions: managePermissions,
    }];
    const photo = await prisma.storedFile.create({
      data: {
        storageProvider: "test",
        storageKey: `qa-birthday-profile-${suffix}`,
        resourceType: "image",
        format: "png",
        secureUrl: "/nifes-logo.png",
        ownerId: publicUser.id,
        category: "PROFILE_PHOTO",
        scopeCampusId: gkCampusId,
        visibility: "PUBLIC",
        mimeType: "image/png",
        sizeBytes: 20_000,
        originalName: "qa-birthday-profile.png",
      },
    });
    await prisma.user.update({ where: { id: publicUser.id }, data: { photoFileId: photo.id } });

    const fallbackPhoto = await prisma.storedFile.create({
      data: {
        storageProvider: "test",
        storageKey: `qa-fallback-profile-${suffix}`,
        resourceType: "image",
        format: "png",
        secureUrl: "/nifes-logo.png",
        ownerId: fallbackUser.id,
        category: "PROFILE_PHOTO",
        scopeCampusId: gkCampusId,
        visibility: "PUBLIC",
        mimeType: "image/png",
        sizeBytes: 20_000,
        originalName: "qa-fallback-profile.png",
      },
    });
    await prisma.user.update({ where: { id: fallbackUser.id }, data: { photoFileId: fallbackPhoto.id } });

    memberActor = actor(publicUser.id, gkCampusId, "GK", []);
    otherMemberActor = actor(hiddenUser.id, gkCampusId, "GK", []);
    optOutActor = actor(optOutUser.id, gkCampusId, "GK", []);
    adminActor = actor(adminUser.id, gkCampusId, "GK", assignments);
    fallbackActor = actor(fallbackUser.id, gkCampusId, "GK", []);
  });

  afterAll(async () => {
    if (gkCampusId) {
      await prisma.birthdayOccurrence.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.storedFile.deleteMany({ where: { ownerId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    for (const key of cloudinaryKeys) {
      if (savedCloudinary[key] === undefined) delete process.env[key];
      else process.env[key] = savedCloudinary[key];
    }
  });

  it("publishes eligible birthdays across campuses while honoring both visibility switches", async () => {
    const result = await publishTodayBirthdays(now);
    expect(result.eligible).toBeGreaterThanOrEqual(2);
    expect(result.failed).toBeGreaterThanOrEqual(2);

    const view = await getPublicBirthdayView(now);
    const ids = view.today.map((celebrant) => celebrant.id);
    expect(ids).toContain(publicUser.id);
    expect(ids).toContain(bossoUser.id);
    expect(ids).not.toContain(hiddenUser.id);
    expect(ids).not.toContain(optOutUser.id);
    expect(view.today.find((celebrant) => celebrant.id === publicUser.id)?.flyerAvailable).toBe(false);
  });

  it("reports a failed flyer when storage is unavailable and keeps the public record visible", async () => {
    const occurrence = await ensureBirthdayOccurrence(publicUser.id, now);
    expect(occurrence).not.toBeNull();
    const result = await publishBirthdayOccurrence(occurrence!.id, { force: true });
    expect(result.status).toBe("FAILED");
    expect(result.error).toBe("STORAGE_NOT_CONFIGURED");
    const refreshed = await prisma.birthdayOccurrence.findUniqueOrThrow({ where: { id: occurrence!.id } });
    expect(refreshed.flyerStatus).toBe("FAILED");
    expect(refreshed.publishedAt).toBeNull();
  });


  it("does not start a second render while a generation claim is active", async () => {
    const claimed = await prisma.birthdayOccurrence.create({
      data: {
        userId: publicUser.id,
        occurrenceYear: today.year - 2,
        occurrenceMonth: today.month,
        occurrenceDay: today.day,
        flyerStatus: "GENERATING",
      },
    });
    try {
      const active = await publishBirthdayOccurrence(claimed.id, { force: true, publish: false });
      expect(active).toMatchObject({ status: "GENERATING", generated: false });

      // A stale claim (older than five minutes) may be taken over. Rendering
      // then reaches the storage step, which fails in this environment.
      await prisma.birthdayOccurrence.update({
        where: { id: claimed.id },
        data: { updatedAt: new Date(Date.now() - 6 * 60 * 1000) },
      });
      const retried = await publishBirthdayOccurrence(claimed.id, { force: true, publish: false });
      expect(retried.error).toBe("STORAGE_NOT_CONFIGURED");
    } finally {
      await prisma.birthdayOccurrence.delete({ where: { id: claimed.id } });
    }
  });

  it("uses January's template for a February birthday without changing the birthday", async () => {
    const feb = await prisma.birthdayOccurrence.create({
      data: {
        userId: publicUser.id,
        occurrenceYear: today.year - 1,
        occurrenceMonth: 2,
        occurrenceDay: 14,
        flyerStatus: "PENDING",
      },
    });
    try {
      const result = await publishBirthdayOccurrence(feb.id, { force: true, publish: false });
      // Storage is intentionally unavailable in this suite. Reaching that error
      // proves the February birthday rendered with the January fallback instead
      // of being skipped for a missing template.
      expect(result).toMatchObject({ status: "FAILED", generated: false, error: "STORAGE_NOT_CONFIGURED" });
      const refreshed = await prisma.birthdayOccurrence.findUniqueOrThrow({ where: { id: feb.id } });
      expect(refreshed.flyerStatus).toBe("FAILED");
      expect(refreshed.flyerError).toBe("STORAGE_NOT_CONFIGURED");
      expect(refreshed.flyerFileId).toBeNull();
      expect(refreshed.occurrenceMonth).toBe(2);
      expect(refreshed.occurrenceDay).toBe(14);
    } finally {
      await prisma.birthdayOccurrence.delete({ where: { id: feb.id } });
    }
  });

  it("automatically attempts a February birthday with the fallback template", async () => {
    const result = await publishTodayBirthdays(fallbackNow);
    expect(result.eligible).toBeGreaterThanOrEqual(1);
    expect(result.failed).toBeGreaterThanOrEqual(1);
    const occurrence = await prisma.birthdayOccurrence.findUniqueOrThrow({
      where: {
        userId_occurrenceYear: {
          userId: fallbackUser.id,
          occurrenceYear: fallbackNow.getUTCFullYear(),
        },
      },
    });
    expect(occurrence.occurrenceMonth).toBe(2);
    expect(occurrence.occurrenceDay).toBe(15);
    expect(occurrence.flyerError).toBe("STORAGE_NOT_CONFIGURED");
    expect(occurrence.flyerError).not.toBe("TEMPLATE_UNAVAILABLE");
  });

  it("keeps fallback flyers available in the member celebration metadata", async () => {
    const celebration = await getOwnBirthdayCelebration(fallbackActor, fallbackNow);
    expect(celebration).toMatchObject({
      name: fallbackUser.name,
      templateAvailable: true,
      templateMessage: null,
    });
    expect(celebration?.previewUrl).toBe(`/api/birthdays/${celebration?.occurrenceId}/flyer`);
  });

  it("returns the member's banner metadata, configurable message and PNG download URL", async () => {
    const celebration = await getOwnBirthdayCelebration(memberActor, now);
    expect(celebration).not.toBeNull();
    expect(celebration).toMatchObject({
      name: publicUser.name,
      firstName: publicUser.name.split(" ")[0],
      campusName: "Gidan Kwano",
      photoUrl: `/api/members/${publicUser.id}/photo`,
      designation: null,
      templateAvailable: true,
      templateMessage: null,
    });
    expect(celebration?.message.length).toBeGreaterThan(10);
    expect(celebration?.chapter.length).toBeGreaterThan(0);
    expect(celebration?.previewUrl).toBe(`/api/birthdays/${celebration?.occurrenceId}/flyer`);
    expect(celebration?.pngDownloadUrl).toBe(`/api/birthdays/${celebration?.occurrenceId}/flyer?download=1&format=png`);
  });

  it("lists manageable records without exposing hidden birthdays", async () => {
    const view = await getAdminBirthdayManagementView(adminActor, now);
    const ids = view.records.map((record) => record.member.id);
    expect(ids).toContain(publicUser.id);
    expect(ids).toContain(optOutUser.id);
    expect(ids).not.toContain(hiddenUser.id);
    expect(view.stats.pending + view.stats.failed).toBeGreaterThan(0);
  });

  it("allows public flyer access and blocks unpublished cross-campus and unrelated members", async () => {
    const occurrence = await ensureBirthdayOccurrence(publicUser.id, now);
    const file = await prisma.storedFile.create({
      data: {
        storageProvider: "test",
        storageKey: `qa-birthday-flyer-${suffix}`,
        resourceType: "image",
        format: "jpg",
        secureUrl: `https://example.test/qa-birthday-flyer-${suffix}.jpg`,
        ownerId: publicUser.id,
        category: "BIRTHDAY_FLYER",
        scopeCampusId: gkCampusId,
        visibility: "PUBLIC",
        mimeType: "image/jpeg",
        sizeBytes: 120_000,
        originalName: `NIFES-Birthday-${suffix}.jpg`,
      },
    });
    await prisma.birthdayOccurrence.update({
      where: { id: occurrence!.id },
      data: {
        flyerStatus: "READY",
        flyerFileId: file.id,
        publishedAt: new Date(),
        generatedAt: new Date(),
        flyerExpiresAt: computeFlyerExpiry(new Date()),
      },
    });

    const publicAccess = await getBirthdayFlyerAccess(null, occurrence!.id);
    expect(publicAccess?.file.id).toBe(file.id);
    expect(publicAccess?.isPublic).toBe(true);

    const selfAccess = await getBirthdayFlyerAccess(memberActor, occurrence!.id);
    expect(selfAccess?.file.id).toBe(file.id);

    // An expired flyer is never served, even before the cleanup job removes it.
    await prisma.birthdayOccurrence.update({ where: { id: occurrence!.id }, data: { flyerExpiresAt: new Date(Date.now() - 1000) } });
    expect(await getBirthdayFlyerAccess(null, occurrence!.id)).toBeNull();
    await prisma.birthdayOccurrence.update({ where: { id: occurrence!.id }, data: { flyerExpiresAt: computeFlyerExpiry(new Date()) } });

    const bossoOccurrence = await ensureBirthdayOccurrence(bossoUser.id, now);
    await prisma.birthdayOccurrence.update({
      where: { id: bossoOccurrence!.id },
      data: { flyerStatus: "READY", publishedAt: null, flyerFileId: null },
    });
    const crossCampus = await getBirthdayFlyerAccess(adminActor, bossoOccurrence!.id);
    expect(crossCampus).toBeNull();

    const optOutOccurrence = await ensureBirthdayOccurrence(optOutUser.id, now);
    const unrelated = await getBirthdayFlyerAccess(otherMemberActor, optOutOccurrence!.id);
    expect(unrelated).toBeNull();

    // A member who opted out may still preview their own flyer, but that must
    // not publish it or create a public page.
    await getBirthdayFlyerAccess(optOutActor, optOutOccurrence!.id);
    const optOutAfter = await prisma.birthdayOccurrence.findUniqueOrThrow({ where: { id: optOutOccurrence!.id } });
    expect(optOutAfter.publishedAt).toBeNull();
  });

  it("claims the member popup once and allows a later celebration without repeating it", async () => {
    const celebration = await getOwnBirthdayCelebration(memberActor, now);
    expect(celebration).not.toBeNull();
    const first = await claimBirthdayPopup(memberActor, celebration, now);
    expect(first?.occurrenceId).toBe(celebration!.occurrenceId);
    const second = await claimBirthdayPopup(memberActor, celebration, now);
    expect(second).toBeNull();
  });

  it("enforces campus scope for publication changes", async () => {
    const denied = await setBirthdayPublication(adminActor, bossoUser.id, false, "QA cross-campus");
    expect(denied).toEqual({ ok: false, reason: "FORBIDDEN" });

    const allowed = await setBirthdayPublication(adminActor, publicUser.id, false, "QA opt-out");
    expect(allowed.ok).toBe(true);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: publicUser.id } });
    expect(user.birthdayPublic).toBe(false);
    const occurrence = await prisma.birthdayOccurrence.findUnique({
      where: { userId_occurrenceYear: { userId: publicUser.id, occurrenceYear: today.year } },
    });
    expect(occurrence?.publishedAt).toBeNull();
    expect(occurrence?.flyerStatus).toBe("SKIPPED");
  });
});
