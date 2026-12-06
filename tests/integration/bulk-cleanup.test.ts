import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import {
  BULK_CLEANUP_CONFIRMATION,
  performBulkCleanup,
  previewBulkCleanup,
} from "@/modules/system/bulk-cleanup.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const superActor: Actor = {
  id: "super_admin",
  status: "ACTIVE",
  isSuperAdmin: true,
  assignments: [
    {
      roleId: "env-super-admin",
      roleKey: "SUPER_ADMIN",
      scopeType: "SYSTEM",
      permissions: [...PERMISSIONS],
    },
  ],
};

function cleanupInput(
  from: Date,
  datasets: Array<"users" | "sessions" | "auditLogs" | "dcgGroups" | "announcements" | "notifications" | "email" | "files">,
) {
  return {
    datasets,
    filters: { campusKey: "GK", from: from.toISOString() },
    reason: `Integration cleanup ${suffix}`,
    confirmation: BULK_CLEANUP_CONFIRMATION,
  };
}

suite("Super Administrator bulk cleanup", () => {
  let gkId = "";
  let bossoId = "";
  let firstStart = new Date();
  let secondStart = new Date();
  let thirdStart = new Date();
  let gkAnnouncementId = "";
  let bossoAnnouncementId = "";
  let dcgGroupId = "";
  let linkedProgramId = "";
  let linkedAnnouncementId = "";
  let userId = "";
  let sessionId = "";
  let notificationId = "";
  let emailId = "";
  let auditId = "";
  let fileId = "";
  let storageKey = "";

  beforeAll(async () => {
    const gk = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    const bosso = await prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } });
    gkId = gk.id;
    bossoId = bosso.id;

    firstStart = new Date();
    const gkAnnouncement = await prisma.announcement.create({
      data: {
        title: `Bulk cleanup GK ${suffix}`,
        body: "<p>GK announcement for cleanup test.</p>",
        audience: "CAMPUS",
        campusId: gkId,
        status: "DRAFT",
      },
    });
    gkAnnouncementId = gkAnnouncement.id;

    const bossoAnnouncement = await prisma.announcement.create({
      data: {
        title: `Bulk cleanup Bosso ${suffix}`,
        body: "<p>Bosso announcement should survive the GK cleanup.</p>",
        audience: "CAMPUS",
        campusId: bossoId,
        status: "DRAFT",
      },
    });
    bossoAnnouncementId = bossoAnnouncement.id;

    secondStart = new Date();
    const group = await prisma.dcgGroup.create({
      data: { campusId: gkId, name: `Bulk cleanup DCG ${suffix}`, location: "GK" },
    });
    dcgGroupId = group.id;

    const program = await prisma.program.create({
      data: {
        title: `Bulk cleanup program ${suffix}`,
        scope: "DCG",
        dcgGroupId: group.id,
        status: "DRAFT",
        startsAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    linkedProgramId = program.id;

    const linkedAnnouncement = await prisma.announcement.create({
      data: {
        title: `Bulk cleanup linked announcement ${suffix}`,
        body: "<p>Linked to a DCG group.</p>",
        audience: "DCG",
        dcgGroupId: group.id,
        status: "DRAFT",
      },
    });
    linkedAnnouncementId = linkedAnnouncement.id;

    thirdStart = new Date();
    const user = await prisma.user.create({
      data: {
        name: `Bulk cleanup user ${suffix}`,
        email: `bulk-cleanup-${suffix}@example.com`,
        campusId: gkId,
        status: "ACTIVE",
      },
    });
    userId = user.id;

    const session = await prisma.session.create({
      data: {
        token: `bulk-cleanup-session-${suffix}`,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        userId,
      },
    });
    sessionId = session.id;

    const notification = await prisma.notification.create({
      data: {
        userId,
        title: `Bulk cleanup notification ${suffix}`,
        body: "Notification for cleanup test.",
        category: "SYSTEM",
      },
    });
    notificationId = notification.id;

    const email = await prisma.emailDeliveryRecord.create({
      data: {
        toEmail: user.email,
        subject: `Bulk cleanup email ${suffix}`,
        template: "bulk-cleanup-test",
        relatedUserId: user.id,
        dedupeKey: `bulk-cleanup-email-${suffix}`,
        status: "SENT",
      },
    });
    emailId = email.id;

    const audit = await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: "bulk_cleanup.test",
        entityType: "User",
        entityId: userId,
        reason: "Integration test",
      },
    });
    auditId = audit.id;
  });

  afterAll(async () => {
    await prisma.announcement.deleteMany({
      where: { id: { in: [bossoAnnouncementId, gkAnnouncementId, linkedAnnouncementId].filter(Boolean) } },
    });
    await prisma.program.deleteMany({ where: { id: linkedProgramId } });
    await prisma.dcgGroup.deleteMany({ where: { id: dcgGroupId } });
    await prisma.session.deleteMany({ where: { id: sessionId } });
    await prisma.notification.deleteMany({ where: { id: notificationId } });
    await prisma.emailDeliveryRecord.deleteMany({ where: { id: emailId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.assetDeletionJob.deleteMany({ where: { storageKey } });
    await prisma.storedFile.deleteMany({ where: { id: fileId } });
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { id: auditId },
          { action: "system.bulk_cleanup", reason: `Integration cleanup ${suffix}` },
        ],
      },
    });
  });

  it("previews the selected campus and time window", async () => {
    const preview = await previewBulkCleanup({ campusKey: "GK", from: firstStart.toISOString() });
    expect(preview.ok).toBe(true);
    if (!preview.ok) return;
    expect(preview.counts.announcements).toBeGreaterThanOrEqual(1);
  });

  it("deletes only explicitly selected audit entries", async () => {
    const [selected, kept] = await Promise.all([
      prisma.auditLog.create({
        data: { action: "bulk_cleanup.selected", entityType: "System", entityId: suffix, reason: "Selected row" },
      }),
      prisma.auditLog.create({
        data: { action: "bulk_cleanup.kept", entityType: "System", entityId: suffix, reason: "Unselected row" },
      }),
    ]);

    const result = await performBulkCleanup(superActor, {
      datasets: ["auditLogs"],
      filters: { auditIds: [selected.id] },
      reason: `Integration cleanup ${suffix}`,
      confirmation: BULK_CLEANUP_CONFIRMATION,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.deleted.auditLogs).toBe(1);
    await expect(prisma.auditLog.findUnique({ where: { id: selected.id } })).resolves.toBeNull();
    await expect(prisma.auditLog.findUnique({ where: { id: kept.id } })).resolves.not.toBeNull();
    await prisma.auditLog.delete({ where: { id: kept.id } });
  });

  it("deletes GK announcements but leaves Bosso records", async () => {
    const result = await performBulkCleanup(superActor, cleanupInput(firstStart, ["announcements"]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.deleted.announcements).toBeGreaterThanOrEqual(1);
    await expect(prisma.announcement.findUnique({ where: { id: gkAnnouncementId } })).resolves.toBeNull();
    await expect(prisma.announcement.findUnique({ where: { id: bossoAnnouncementId } })).resolves.not.toBeNull();
  });

  it("removes a DCG group with its linked programs and announcements", async () => {
    // The announcement pass above also removes GK-scoped DCG announcements, so recreate one for this group.
    const replacement = await prisma.announcement.create({
      data: {
        title: `Bulk cleanup replacement announcement ${suffix}`,
        body: "<p>Linked to a DCG group.</p>",
        audience: "DCG",
        dcgGroupId,
        status: "DRAFT",
      },
    });
    linkedAnnouncementId = replacement.id;

    const result = await performBulkCleanup(superActor, cleanupInput(secondStart, ["dcgGroups"]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.deleted.dcgGroups).toBe(1);
    expect(result.related.programs).toBe(1);
    expect(result.related.announcements).toBe(1);
    await expect(prisma.dcgGroup.findUnique({ where: { id: dcgGroupId } })).resolves.toBeNull();
    await expect(prisma.program.findUnique({ where: { id: linkedProgramId } })).resolves.toBeNull();
    await expect(prisma.announcement.findUnique({ where: { id: linkedAnnouncementId } })).resolves.toBeNull();
  });

  it("clears sessions, audit logs, notifications and finally the user", async () => {
    const sessions = await performBulkCleanup(superActor, cleanupInput(thirdStart, ["sessions"]));
    expect(sessions.ok).toBe(true);
    await expect(prisma.session.findUnique({ where: { id: sessionId } })).resolves.toBeNull();
    await expect(prisma.user.findUnique({ where: { id: userId } })).resolves.not.toBeNull();

    const audits = await performBulkCleanup(superActor, cleanupInput(thirdStart, ["auditLogs"]));
    expect(audits.ok).toBe(true);
    await expect(prisma.auditLog.findUnique({ where: { id: auditId } })).resolves.toBeNull();
    await expect(prisma.user.findUnique({ where: { id: userId } })).resolves.not.toBeNull();

    const notifications = await performBulkCleanup(superActor, cleanupInput(thirdStart, ["notifications"]));
    expect(notifications.ok).toBe(true);
    await expect(prisma.notification.findUnique({ where: { id: notificationId } })).resolves.toBeNull();

    const emails = await performBulkCleanup(superActor, cleanupInput(thirdStart, ["email"]));
    expect(emails.ok).toBe(true);
    if (!emails.ok) return;
    expect(emails.deleted.email).toBeGreaterThanOrEqual(1);
    await expect(prisma.emailDeliveryRecord.findUnique({ where: { id: emailId } })).resolves.toBeNull();

    const users = await performBulkCleanup(superActor, cleanupInput(thirdStart, ["users"]));
    expect(users.ok).toBe(true);
    if (!users.ok) return;
    expect(users.deleted.users).toBeGreaterThanOrEqual(1);
    await expect(prisma.user.findUnique({ where: { id: userId } })).resolves.toBeNull();
  });

  it("queues storage cleanup instead of deleting file metadata before the provider responds", async () => {
    const fileStart = new Date();
    storageKey = `bulk-cleanup-file-${suffix}`;
    const file = await prisma.storedFile.create({
      data: {
        storageKey,
        category: "DOCUMENT",
        visibility: "PRIVATE",
        mimeType: "application/pdf",
        sizeBytes: 128,
        originalName: `bulk-cleanup-${suffix}.pdf`,
        scopeCampusId: gkId,
      },
    });
    fileId = file.id;

    const result = await performBulkCleanup(superActor, cleanupInput(fileStart, ["files"]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.deleted.files).toBe(1);
    expect(result.related.files).toBeGreaterThanOrEqual(1);
    expect(result.storage).toBeDefined();
    const job = await prisma.assetDeletionJob.findFirst({ where: { storageKey } });
    expect(job).not.toBeNull();
  });
});
