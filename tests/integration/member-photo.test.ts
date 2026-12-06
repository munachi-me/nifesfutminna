import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import { retrieveMemberPhoto } from "@/modules/files/files.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("member photo access", () => {
  let campusId = "";
  let unitId = "";
  let familyId = "";
  let viewerId = "";
  let sharedUnitId = "";
  let sharedFamilyId = "";
  let unrelatedId = "";
  let sharedUnitTargetId = "";
  let sharedFamilyTargetId = "";
  let unrelatedTargetId = "";
  let fileId = "";
  let familyFileId = "";
  let unrelatedFileId = "";

  async function createTarget(label: string) {
    const user = await prisma.user.create({
      data: { name: `QA Photo ${label}`, email: `qa-photo-${label}-${suffix}@example.com`, campusId, status: "ACTIVE" },
    });
    return user.id;
  }

  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    campusId = campus.id;
    const unit = await prisma.unit.findFirstOrThrow({ where: { campusId, key: "PRAYER" } });
    unitId = unit.id;
    const family = await prisma.campusFamily.findFirstOrThrow({ where: { campusId, identity: { level: "200" } } });
    familyId = family.id;

    const viewer = await prisma.user.create({
      data: { name: `QA Photo Viewer ${suffix}`, email: `qa-photo-viewer-${suffix}@example.com`, campusId, status: "ACTIVE" },
    });
    viewerId = viewer.id;
    await prisma.unitMembership.create({ data: { unitId, userId: viewerId } });
    await prisma.familyMembership.create({ data: { familyId, userId: viewerId } });

    sharedUnitId = await createTarget("unit");
    sharedFamilyId = await createTarget("family");
    unrelatedId = await createTarget("unrelated");
    sharedUnitTargetId = sharedUnitId;
    sharedFamilyTargetId = sharedFamilyId;
    unrelatedTargetId = unrelatedId;

    await prisma.unitMembership.create({ data: { unitId, userId: sharedUnitId } });
    await prisma.familyMembership.create({ data: { familyId, userId: sharedFamilyId } });

    const file = await prisma.storedFile.create({
      data: {
        storageKey: `qa-photo-${suffix}`,
        category: "PROFILE_PHOTO",
        mimeType: "image/jpeg",
        sizeBytes: 100,
        originalName: "photo.jpg",
        ownerId: sharedUnitId,
        visibility: "PRIVATE",
      },
    });
    fileId = file.id;
    await prisma.user.update({ where: { id: sharedUnitId }, data: { photoFileId: file.id } });
    const familyFile = await prisma.storedFile.create({
      data: {
        storageKey: `qa-photo-family-${suffix}`,
        category: "PROFILE_PHOTO",
        mimeType: "image/jpeg",
        sizeBytes: 100,
        originalName: "photo.jpg",
        ownerId: sharedFamilyId,
        visibility: "PRIVATE",
      },
    });
    familyFileId = familyFile.id;
    await prisma.user.update({ where: { id: sharedFamilyId }, data: { photoFileId: familyFile.id } });
    const unrelatedFile = await prisma.storedFile.create({
      data: {
        storageKey: `qa-photo-unrelated-${suffix}`,
        category: "PROFILE_PHOTO",
        mimeType: "image/jpeg",
        sizeBytes: 100,
        originalName: "photo.jpg",
        ownerId: unrelatedId,
        visibility: "PRIVATE",
      },
    });
    unrelatedFileId = unrelatedFile.id;
    await prisma.user.update({ where: { id: unrelatedId }, data: { photoFileId: unrelatedFile.id } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { id: { in: [viewerId, sharedUnitId, sharedFamilyId, unrelatedId].filter(Boolean) } },
    });
    await prisma.storedFile.deleteMany({ where: { id: { in: [fileId, familyFileId, unrelatedFileId].filter(Boolean) } } });
  });

  function actorFor(userId: string): Actor {
    return { id: userId, status: "ACTIVE", campusId, assignments: [] };
  }

  it("rejects unauthenticated access", async () => {
    const response = await retrieveMemberPhoto(sharedUnitId, null);
    expect(response.status).toBe(401);
  });

  it("allows a member who shares an active unit", async () => {
    const response = await retrieveMemberPhoto(sharedUnitTargetId, actorFor(viewerId));
    expect([401, 403]).not.toContain(response.status);
  });

  it("allows a member who shares an active family", async () => {
    const response = await retrieveMemberPhoto(sharedFamilyTargetId, actorFor(viewerId));
    expect([401, 403]).not.toContain(response.status);
  });

  it("denies a member with no shared unit or family", async () => {
    const response = await retrieveMemberPhoto(unrelatedTargetId, actorFor(viewerId));
    expect(response.status).toBe(403);
  });
});
