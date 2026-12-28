import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { StoredFile } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";
import { computeFlyerExpiry } from "@/modules/birthdays/birthday-flyer-retention";
import { publishBirthdayOccurrence, regenerateBirthdayFlyer } from "@/modules/birthdays/birthday-celebration.service";

const storage = vi.hoisted(() => ({
  uploadGeneratedFile: vi.fn(),
  deleteSystemFile: vi.fn(),
}));

vi.mock("@/modules/files/files.service", () => ({
  uploadGeneratedFile: storage.uploadGeneratedFile,
  deleteSystemFile: storage.deleteSystemFile,
}));

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const cloudinaryKeys = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"] as const;
const savedCloudinary: Record<string, string | undefined> = {};

interface UploadInput {
  name: string;
  mimeType: string;
  content: Buffer;
  category: string;
  ownerId: string | null;
  scopeCampusId?: string | null;
  description?: string;
  visibility?: "PUBLIC" | "PRIVATE";
}

suite("birthday flyer regeneration", () => {
  const userIds: string[] = [];
  const occurrenceIds: string[] = [];
  let campusId = "";
  let memberId = "";
  let actor: Actor;
  let oldFileId = "";
  let occurrenceId = "";
  let failedOccurrenceId = "";
  let failedOldFileId = "";

  async function createMember(name: string, role: "member" | "admin") {
    const user = await prisma.user.create({
      data: {
        name,
        email: `qa-flyer-${role}-${suffix}@example.com`,
        campusId,
        status: "ACTIVE",
        emailVerified: true,
        birthdayDay: 15,
        birthdayMonth: 1,
        birthdayVisible: true,
        birthdayPublic: false,
      },
    });
    userIds.push(user.id);
    const photo = await prisma.storedFile.create({
      data: {
        storageProvider: "test",
        storageKey: `qa-flyer-photo-${role}-${suffix}`,
        resourceType: "image",
        format: "png",
        secureUrl: "/nifes-logo.png",
        ownerId: user.id,
        category: "PROFILE_PHOTO",
        scopeCampusId: campusId,
        visibility: "PUBLIC",
        mimeType: "image/png",
        sizeBytes: 20_000,
        originalName: `qa-flyer-photo-${role}.png`,
      },
    });
    await prisma.user.update({ where: { id: user.id }, data: { photoFileId: photo.id } });
    return user;
  }

  async function createPreviousFlyer(ownerId: string, label: string) {
    return prisma.storedFile.create({
      data: {
        storageProvider: "test",
        storageKey: `qa-flyer-old-${label}-${suffix}`,
        resourceType: "image",
        format: "png",
        secureUrl: `https://example.test/old-flyer-${label}-${suffix}.png`,
        ownerId,
        category: "BIRTHDAY_FLYER",
        scopeCampusId: campusId,
        visibility: "PRIVATE",
        mimeType: "image/png",
        sizeBytes: 1_000,
        originalName: `old-flyer-${label}.png`,
      },
    });
  }

  beforeAll(async () => {
    for (const key of cloudinaryKeys) {
      savedCloudinary[key] = process.env[key];
      delete process.env[key];
    }
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    campusId = campus.id;
    const [member, admin] = await Promise.all([createMember("QA Flyer Member", "member"), createMember("QA Flyer Admin", "admin")]);
    memberId = member.id;

    const permissions: PermissionKey[] = ["members:read", "birthdays:manage"];
    actor = {
      id: admin.id,
      status: "ACTIVE",
      campusId,
      campusKey: "GK",
      assignments: [
        {
          roleId: `qa-flyer-role-${suffix}`,
          roleKey: "CAMPUS_PRESIDENT",
          scopeType: "CAMPUS",
          campusId,
          permissions,
        },
      ],
    };

    const oldFile = await createPreviousFlyer(member.id, "primary");
    oldFileId = oldFile.id;
    const occurrence = await prisma.birthdayOccurrence.create({
      data: {
        userId: member.id,
        occurrenceYear: new Date().getUTCFullYear() - 5,
        occurrenceMonth: 1,
        occurrenceDay: 15,
        flyerStatus: "READY",
        flyerFileId: oldFile.id,
        generatedAt: new Date(Date.now() - 60_000),
        flyerExpiresAt: computeFlyerExpiry(new Date(Date.now() - 60_000)),
      },
    });
    occurrenceId = occurrence.id;
    occurrenceIds.push(occurrence.id);

    const failedOldFile = await createPreviousFlyer(member.id, "failed");
    failedOldFileId = failedOldFile.id;
    const failedOccurrence = await prisma.birthdayOccurrence.create({
      data: {
        userId: member.id,
        occurrenceYear: new Date().getUTCFullYear() - 4,
        occurrenceMonth: 1,
        occurrenceDay: 15,
        flyerStatus: "READY",
        flyerFileId: failedOldFile.id,
        generatedAt: new Date(Date.now() - 120_000),
        flyerExpiresAt: computeFlyerExpiry(new Date(Date.now() - 120_000)),
      },
    });
    failedOccurrenceId = failedOccurrence.id;
    occurrenceIds.push(failedOccurrence.id);

    storage.uploadGeneratedFile.mockImplementation(async (input: UploadInput): Promise<StoredFile> => {
      return prisma.storedFile.create({
        data: {
          storageProvider: "test",
          storageKey: `qa-flyer-new-${suffix}-${Date.now()}`,
          resourceType: "image",
          format: "png",
          secureUrl: `https://example.test/new-flyer-${suffix}.png`,
          ownerId: input.ownerId,
          category: input.category,
          scopeCampusId: input.scopeCampusId ?? null,
          visibility: input.visibility ?? "PUBLIC",
          mimeType: input.mimeType,
          sizeBytes: input.content.byteLength,
          originalName: input.name,
        },
      });
    });
    storage.deleteSystemFile.mockImplementation(async (fileId: string) => {
      const result = await prisma.storedFile.deleteMany({ where: { id: fileId } });
      return result.count > 0;
    });
  });

  afterAll(async () => {
    if (occurrenceIds.length) await prisma.birthdayOccurrence.deleteMany({ where: { id: { in: occurrenceIds } } });
    if (userIds.length) {
      await prisma.auditLog.deleteMany({
        where: {
          OR: [
            { actorId: { in: userIds } },
            { entityType: "BirthdayOccurrence", entityId: { in: occurrenceIds } },
          ],
        },
      });
      await prisma.storedFile.deleteMany({ where: { ownerId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    for (const key of cloudinaryKeys) {
      if (savedCloudinary[key] === undefined) delete process.env[key];
      else process.env[key] = savedCloudinary[key];
    }
  });

  it("force-regenerates a live flyer, keeps the old file until the replacement is stored, then replaces it", async () => {
    const oldBefore = await prisma.storedFile.findUnique({ where: { id: oldFileId } });
    expect(oldBefore).not.toBeNull();
    const before = await prisma.birthdayOccurrence.findUniqueOrThrow({ where: { id: occurrenceId } });

    storage.uploadGeneratedFile.mockClear();
    storage.deleteSystemFile.mockClear();
    storage.uploadGeneratedFile.mockImplementationOnce(async (input: UploadInput): Promise<StoredFile> => {
      expect(await prisma.storedFile.findUnique({ where: { id: oldFileId } })).not.toBeNull();
      return prisma.storedFile.create({
        data: {
          storageProvider: "test",
          storageKey: `qa-flyer-new-success-${suffix}-${Date.now()}`,
          resourceType: "image",
          format: "png",
          secureUrl: `https://example.test/new-success-${suffix}.png`,
          ownerId: input.ownerId,
          category: input.category,
          scopeCampusId: input.scopeCampusId ?? null,
          visibility: input.visibility ?? "PUBLIC",
          mimeType: input.mimeType,
          sizeBytes: input.content.byteLength,
          originalName: input.name,
        },
      });
    });

    const result = await regenerateBirthdayFlyer(actor, occurrenceId);
    expect(result).toEqual({ ok: true, status: "READY" });

    const refreshed = await prisma.birthdayOccurrence.findUniqueOrThrow({ where: { id: occurrenceId } });
    expect(refreshed.flyerFileId).not.toBe(oldFileId);
    expect(refreshed.flyerStatus).toBe("READY");
    expect(refreshed.flyerError).toBeNull();
    expect(refreshed.flyerTemplateVersion).toBeGreaterThan(0);
    expect(refreshed.flyerProfileHash).toMatch(/^[a-f0-9]{64}$/);
    expect(refreshed.generatedAt!.getTime()).toBeGreaterThan(before.generatedAt!.getTime());
    expect(refreshed.flyerExpiresAt).not.toBeNull();
    expect(Math.abs(refreshed.flyerExpiresAt!.getTime() - refreshed.generatedAt!.getTime() - 24 * 60 * 60 * 1000)).toBeLessThan(5_000);

    expect(await prisma.storedFile.findUnique({ where: { id: oldFileId } })).toBeNull();
    const replacement = await prisma.storedFile.findUniqueOrThrow({ where: { id: refreshed.flyerFileId! } });
    expect(replacement.category).toBe("BIRTHDAY_FLYER");
    expect(replacement.ownerId).toBe(memberId);
    expect(replacement.mimeType).toBe("image/png");
    expect(storage.deleteSystemFile).toHaveBeenCalledWith(oldFileId);
    expect(storage.uploadGeneratedFile).toHaveBeenCalledTimes(1);
  }, 60_000);

  it("keeps the previous flyer when regeneration fails before storage replaces it", async () => {
    const oldBefore = await prisma.storedFile.findUniqueOrThrow({ where: { id: failedOldFileId } });
    const before = await prisma.birthdayOccurrence.findUniqueOrThrow({ where: { id: failedOccurrenceId } });
    storage.uploadGeneratedFile.mockRejectedValueOnce(new Error("UPLOAD_FAILED"));
    storage.deleteSystemFile.mockClear();

    const result = await regenerateBirthdayFlyer(actor, failedOccurrenceId);
    expect(result).toEqual({ ok: false, reason: "UPLOAD_FAILED" });

    const refreshed = await prisma.birthdayOccurrence.findUniqueOrThrow({ where: { id: failedOccurrenceId } });
    expect(refreshed.flyerStatus).toBe("READY");
    expect(refreshed.flyerFileId).toBe(failedOldFileId);
    expect(refreshed.generatedAt?.getTime()).toBe(before.generatedAt?.getTime());
    expect(refreshed.flyerError).toBe("UPLOAD_FAILED");
    expect(await prisma.storedFile.findUnique({ where: { id: oldBefore.id } })).not.toBeNull();
    expect(storage.deleteSystemFile).not.toHaveBeenCalled();
  }, 60_000);

  it("still renders a complete flyer for an explicit forced publish pass", async () => {
    const result = await publishBirthdayOccurrence(occurrenceId, { force: true, publish: false });
    expect(result).toEqual({ occurrenceId, status: "READY", generated: true });
  }, 60_000);
});
