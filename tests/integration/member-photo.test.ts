import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import { retrieveMemberPhoto } from "@/modules/files/files.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("member profile photo public access", () => {
  let campusId = "";
  let ownerId = "";
  let privateFileId = "";
  let publicFileId = "";
  let nonProfileFileId = "";

  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    campusId = campus.id;
    const owner = await prisma.user.create({
      data: {
        name: `QA Photo Owner ${suffix}`,
        email: `qa-photo-owner-${suffix}@example.com`,
        campusId,
        status: "ACTIVE",
      },
    });
    ownerId = owner.id;

    const privateFile = await prisma.storedFile.create({
      data: {
        storageKey: `qa-photo-private-${suffix}`,
        category: "PROFILE_PHOTO",
        mimeType: "image/jpeg",
        sizeBytes: 100,
        originalName: "photo.jpg",
        ownerId,
        visibility: "PRIVATE",
      },
    });
    privateFileId = privateFile.id;
    await prisma.user.update({ where: { id: ownerId }, data: { photoFileId: privateFile.id } });

    const publicFile = await prisma.storedFile.create({
      data: {
        storageKey: `qa-photo-public-${suffix}`,
        category: "PROFILE_PHOTO",
        mimeType: "image/webp",
        sizeBytes: 100,
        originalName: "photo.webp",
        ownerId,
        visibility: "PUBLIC",
        secureUrl: `https://res.cloudinary.com/qa/image/upload/qa-photo-public-${suffix}.webp`,
      },
    });
    publicFileId = publicFile.id;

    const nonProfile = await prisma.storedFile.create({
      data: {
        storageKey: `qa-not-a-photo-${suffix}`,
        category: "DCG_RESOURCE",
        mimeType: "application/pdf",
        sizeBytes: 100,
        originalName: "guide.pdf",
        ownerId,
        visibility: "PRIVATE",
      },
    });
    nonProfileFileId = nonProfile.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: ownerId } });
    await prisma.storedFile.deleteMany({
      where: { id: { in: [privateFileId, publicFileId, nonProfileFileId].filter(Boolean) } },
    });
  });

  function actorFor(userId: string): Actor {
    return { id: userId, status: "ACTIVE", campusId, assignments: [] };
  }

  it("does not require an authenticated viewer for a profile photo", async () => {
    const response = await retrieveMemberPhoto(ownerId, null);
    expect([401, 403]).not.toContain(response.status);
  });

  it("serves a legacy private profile photo without exposing other private files", async () => {
    const response = await retrieveMemberPhoto(ownerId, actorFor("unrelated-viewer"));
    expect([401, 403]).not.toContain(response.status);
  });

  it("redirects a public profile photo to its delivery URL", async () => {
    await prisma.user.update({ where: { id: ownerId }, data: { photoFileId: publicFileId } });
    const response = await retrieveMemberPhoto(ownerId, null);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toContain("qa-photo-public");
  });

  it("refuses to serve a non-profile file through the profile photo endpoint", async () => {
    await prisma.user.update({ where: { id: ownerId }, data: { photoFileId: nonProfileFileId } });
    const response = await retrieveMemberPhoto(ownerId, null);
    expect(response.status).toBe(404);
  });
});
