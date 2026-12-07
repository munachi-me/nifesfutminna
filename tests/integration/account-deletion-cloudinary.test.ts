import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey, RoleAssignmentLike } from "@/lib/rbac/permissions";
import {
  requestAccountDeletion,
  reviewAccountDeletionRequest,
} from "@/modules/members/account-deletion.service";
import { retryAssetDeletionJobs } from "@/modules/files/asset-cleanup.service";
import { deleteMemberPermanently } from "@/modules/system/purge.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const userIds: string[] = [];
const fileIds: string[] = [];
let campusId = "";
let reviewerActor: Actor;
let adminActor: Actor;
let adminRoleId = "";

async function actorFor(userId: string): Promise<Actor> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const rows = await prisma.roleAssignment.findMany({
    where: { userId },
    include: { role: { include: { rolePerms: { include: { permission: true } } } } },
  });
  const assignments: RoleAssignmentLike[] = rows.map((row) => ({
    roleId: row.roleId,
    roleKey: row.role.key as RoleAssignmentLike["roleKey"],
    scopeType: row.scopeType,
    campusId: row.campusId,
    unitId: row.unitId,
    familyId: row.familyId,
    dcgGroupId: row.dcgGroupId,
    genderScope: row.genderScope,
    effectiveFrom: row.effectiveFrom,
    effectiveUntil: row.effectiveUntil,
    permissions: row.role.rolePerms.map((entry) => entry.permission.key as PermissionKey),
  }));
  return { id: user.id, status: user.status, campusId: user.campusId, assignments };
}

async function createMember(label: string) {
  const user = await prisma.user.create({
    data: { name: `QA ${label}`, email: `qa-${label}-${suffix}@example.com`, campusId, status: "ACTIVE" },
  });
  userIds.push(user.id);
  return user;
}

async function attachPhoto(userId: string, label: string) {
  const file = await prisma.storedFile.create({
    data: {
      storageKey: `qa/${label}-${suffix}`,
      category: "PROFILE_PHOTO",
      ownerId: userId,
      uploadedById: userId,
      visibility: "PUBLIC",
      mimeType: "image/png",
      sizeBytes: 1024,
      originalName: `${label}.png`,
      secureUrl: `https://res.cloudinary.com/example/image/upload/qa/${label}-${suffix}.png`,
      resourceType: "image",
      format: "png",
      scopeCampusId: campusId,
    },
  });
  fileIds.push(file.id);
  await prisma.user.update({ where: { id: userId }, data: { photoFileId: file.id } });
  return file;
}

function stubSuccessfulCloudinary() {
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "qa-cloud");
  vi.stubEnv("CLOUDINARY_API_KEY", "qa-key");
  vi.stubEnv("CLOUDINARY_API_SECRET", "qa-secret");
  return vi.fn(async () =>
    new Response(JSON.stringify({ result: "ok" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  );
}

suite("Cloudinary cleanup during account deletion", () => {
  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    campusId = campus.id;
    const memberRole = await prisma.role.findUniqueOrThrow({ where: { key: "MEMBER" } });
    const superRole = await prisma.role.findUniqueOrThrow({ where: { key: "SUPER_ADMIN" } });
    const systemPermission = await prisma.permission.findUniqueOrThrow({ where: { key: "system:manage" } });

    const reviewer = await createMember("cloudinary-reviewer");
    const admin = await createMember("cloudinary-admin");
    await prisma.roleAssignment.create({ data: { userId: reviewer.id, roleId: superRole.id, scopeType: "SYSTEM" } });

    const adminRole = await prisma.role.create({
      data: {
        key: `QA_PURGE_${suffix}`,
        name: "QA purge administrator",
        isSystem: false,
        rolePerms: { create: { permissionId: systemPermission.id } },
      },
    });
    adminRoleId = adminRole.id;
    await prisma.roleAssignment.create({ data: { userId: admin.id, roleId: adminRole.id, scopeType: "SYSTEM" } });

    // Keep a normal member role row so the reviewer/admin accounts are realistic.
    await prisma.roleAssignment.create({ data: { userId: reviewer.id, roleId: memberRole.id, scopeType: "CAMPUS", campusId } });
    await prisma.roleAssignment.create({ data: { userId: admin.id, roleId: memberRole.id, scopeType: "CAMPUS", campusId } });

    reviewerActor = await actorFor(reviewer.id);
    adminActor = await actorFor(admin.id);
  });

  beforeEach(() => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "");
    vi.stubEnv("CLOUDINARY_API_KEY", "");
    vi.stubEnv("CLOUDINARY_API_SECRET", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  afterAll(async () => {
    const requestIds = (
      await prisma.accountDeletionRequest.findMany({ where: { userId: { in: userIds } }, select: { id: true } })
    ).map((row) => row.id);
    await prisma.assetDeletionJob.deleteMany({
      where: { OR: [{ ownerId: { in: userIds } }, { requestId: { in: requestIds } }] },
    });
    await prisma.accountDeletionRequest.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { actorId: { in: userIds } },
          { entityType: "User", entityId: { in: userIds } },
          { entityType: "AccountDeletionRequest", entityId: { in: requestIds } },
        ],
      },
    });
    await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.emailDeliveryRecord.deleteMany({ where: { relatedUserId: { in: userIds } } });
    await prisma.storedFile.deleteMany({ where: { id: { in: fileIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    if (adminRoleId) await prisma.role.deleteMany({ where: { id: adminRoleId } });
  });

  it("deletes a member's Cloudinary profile image after approved self-deletion, then retries a failed provider cleanup", async () => {
    const member = await createMember("self-deletion");
    const photo = await attachPhoto(member.id, "self-photo");
    const actor = await actorFor(member.id);

    const requested = await requestAccountDeletion(actor, "QA cloudinary cleanup");
    expect(requested.ok).toBe(true);
    if (!requested.ok) return;

    const reviewed = await reviewAccountDeletionRequest({
      actor: reviewerActor,
      requestId: requested.requestId,
      decision: "APPROVED",
    });
    expect(reviewed.ok).toBe(true);
    if (!reviewed.ok) return;
    expect(reviewed.cleanup?.failed).toBe(1);

    const job = await prisma.assetDeletionJob.findFirstOrThrow({ where: { requestId: requested.requestId } });
    expect(job.storageKey).toBe(photo.storageKey);
    expect(job.status).toBe("FAILED");
    expect(job.lastError).toContain("STORAGE_NOT_CONFIGURED");

    const request = await prisma.accountDeletionRequest.findUniqueOrThrow({ where: { id: requested.requestId } });
    expect(request.cleanupCompletedAt).toBeNull();
    expect(await prisma.storedFile.findUnique({ where: { id: photo.id } })).not.toBeNull();
    const anonymised = await prisma.user.findUniqueOrThrow({ where: { id: member.id } });
    expect(anonymised.photoFileId).toBeNull();

    const fetchMock = stubSuccessfulCloudinary();
    vi.stubGlobal("fetch", fetchMock);
    const retried = await retryAssetDeletionJobs(reviewerActor, [job.id]);
    expect(retried.ok).toBe(true);
    if (!retried.ok) return;
    expect(retried.result.succeeded).toBe(1);
    expect(retried.result.failed).toBe(0);

    expect(await prisma.storedFile.findUnique({ where: { id: photo.id } })).toBeNull();
    const completed = await prisma.accountDeletionRequest.findUniqueOrThrow({ where: { id: requested.requestId } });
    expect(completed.cleanupCompletedAt).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/image/destroy"),
      expect.objectContaining({ method: "POST" }),
    );
    const call = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = call[1].body as FormData;
    expect(body.get("public_id")).toBe(photo.storageKey);

    const repeated = await retryAssetDeletionJobs(reviewerActor, [job.id]);
    expect(repeated.ok).toBe(true);
    if (repeated.ok) expect(repeated.result.succeeded).toBe(0);
  });

  it("cleans up a profile image when an authorised administrator permanently deletes a member", async () => {
    const member = await createMember("admin-deletion");
    const photo = await attachPhoto(member.id, "admin-photo");
    const fetchMock = stubSuccessfulCloudinary();
    vi.stubGlobal("fetch", fetchMock);

    const result = await deleteMemberPermanently(adminActor, member.id, "QA admin deletion");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.cleanup?.succeeded).toBe(1);
    expect(result.cleanup?.failed).toBe(0);

    expect(await prisma.user.findUnique({ where: { id: member.id } })).toBeNull();
    expect(await prisma.storedFile.findUnique({ where: { id: photo.id } })).toBeNull();
    const job = await prisma.assetDeletionJob.findFirstOrThrow({ where: { ownerId: member.id } });
    expect(job.status).toBe("SUCCEEDED");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const audit = await prisma.auditLog.findFirst({
      where: { action: "account.delete.permanent", entityId: member.id },
    });
    expect(audit).not.toBeNull();

    const repeated = await deleteMemberPermanently(adminActor, member.id, "QA repeated deletion");
    expect(repeated).toEqual({ ok: false, reason: "NOT_FOUND" });
  });

  it("cleans up a profile image when the Super Administrator permanently deletes a member", async () => {
    const member = await createMember("super-deletion");
    const photo = await attachPhoto(member.id, "super-photo");
    const fetchMock = stubSuccessfulCloudinary();
    vi.stubGlobal("fetch", fetchMock);

    const result = await deleteMemberPermanently(reviewerActor, member.id, "QA super deletion");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.cleanup?.succeeded).toBe(1);
    expect(await prisma.storedFile.findUnique({ where: { id: photo.id } })).toBeNull();
  });

  it("handles a member without a profile image without creating a cleanup job", async () => {
    const member = await createMember("no-photo");
    const actor = await actorFor(member.id);
    const requested = await requestAccountDeletion(actor, "QA no photo");
    expect(requested.ok).toBe(true);
    if (!requested.ok) return;

    const reviewed = await reviewAccountDeletionRequest({
      actor: reviewerActor,
      requestId: requested.requestId,
      decision: "APPROVED",
    });
    expect(reviewed.ok).toBe(true);
    if (!reviewed.ok) return;
    expect(reviewed.cleanup?.queued).toBe(0);

    const request = await prisma.accountDeletionRequest.findUniqueOrThrow({ where: { id: requested.requestId } });
    expect(request.cleanupCompletedAt).not.toBeNull();
    expect(await prisma.assetDeletionJob.count({ where: { requestId: requested.requestId } })).toBe(0);
  });
});
