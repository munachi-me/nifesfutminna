import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "@/lib/rbac/authorize";
import { getCampusPrisma } from "@/lib/db/client";
import {
  addPrayerRequestNote,
  assignPrayerRequest,
  deletePrayerRequest,
  getPrayerAccess,
  getPrayerRequestForActor,
  listPrayerRequests,
  submitPrayerRequest,
  updatePrayerRequestStatus,
} from "@/modules/prayer/prayer.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const gk = getCampusPrisma("GK");
const bosso = getCampusPrisma("BOSSO");

suite("private prayer requests", () => {
  let gkCampusId = "";
  let headId = "";
  let teamMemberId = "";
  let gkRequestId = "";
  let bossoRequestId = "";

  const head: Actor = {
    id: "",
    status: "ACTIVE",
    campusId: "",
    assignments: [],
  };
  const outsider: Actor = {
    id: "",
    status: "ACTIVE",
    campusId: "",
    assignments: [],
  };
  const superAdmin: Actor = {
    id: "super_admin",
    status: "ACTIVE",
    isSuperAdmin: true,
    assignments: [
      {
        roleId: "env-super-admin",
        roleKey: "SUPER_ADMIN",
        scopeType: "SYSTEM",
        permissions: ["system:manage"],
      },
    ],
  };

  beforeAll(async () => {
    const campus = await gk.campus.findUniqueOrThrow({ where: { key: "GK" } });
    gkCampusId = campus.id;
    const prayerUnit = await gk.unit.findFirstOrThrow({ where: { campusId: gkCampusId, key: "PRAYER" } });

    const [headUser, teamUser, outsiderUser] = await Promise.all([
      gk.user.create({ data: { name: `QA Prayer Head ${suffix}`, email: `qa-prayer-head-${suffix}@example.com`, campusId: gkCampusId, status: "ACTIVE" } }),
      gk.user.create({ data: { name: `QA Prayer Team ${suffix}`, email: `qa-prayer-team-${suffix}@example.com`, campusId: gkCampusId, status: "ACTIVE" } }),
      gk.user.create({ data: { name: `QA Prayer Outsider ${suffix}`, email: `qa-prayer-outsider-${suffix}@example.com`, campusId: gkCampusId, status: "ACTIVE" } }),
    ]);
    headId = headUser.id;
    teamMemberId = teamUser.id;
    head.id = headUser.id;
    head.campusId = gkCampusId;
    outsider.id = outsiderUser.id;
    outsider.campusId = gkCampusId;

    await Promise.all([
      gk.unitMembership.create({ data: { unitId: prayerUnit.id, userId: headId, role: "HEAD", status: "ACTIVE" } }),
      gk.unitMembership.create({ data: { unitId: prayerUnit.id, userId: teamMemberId, role: "MEMBER", status: "ACTIVE" } }),
    ]);
  });

  afterAll(async () => {
    const ids = [gkRequestId, bossoRequestId].filter(Boolean);
    await Promise.all([
      gk.prayerRequest.deleteMany({ where: { OR: [{ submissionId: { startsWith: `qa-prayer-${suffix}` } }, { id: { in: ids } }] } }),
      bosso.prayerRequest.deleteMany({ where: { OR: [{ submissionId: { startsWith: `qa-prayer-${suffix}` } }, { id: { in: ids } }] } }),
    ]);
    await Promise.all([
      gk.auditLog.deleteMany({ where: { entityType: "PrayerRequest", entityId: { in: ids } } }),
      bosso.auditLog.deleteMany({ where: { entityType: "PrayerRequest", entityId: { in: ids } } }),
    ]);
    await gk.notification.deleteMany({ where: { userId: { in: [headId, teamMemberId, outsider.id].filter(Boolean) } } });
    await gk.unitMembership.deleteMany({ where: { userId: { in: [headId, teamMemberId].filter(Boolean) } } });
    await gk.user.deleteMany({ where: { id: { in: [headId, teamMemberId, outsider.id].filter(Boolean) } } });
  });

  it("requires a campus so requests are routed to the right prayer team", async () => {
    const result = await submitPrayerRequest({ campusKey: "", phone: "08031234567", body: "Please pray for this request." });
    expect(result.ok).toBe(false);
  });

  it("requires a valid phone number for follow-up", async () => {
    await expect(submitPrayerRequest({ campusKey: "GK", body: "Please pray for this request." })).resolves.toEqual({
      ok: false,
      reason: "INVALID_PHONE",
    });
    await expect(submitPrayerRequest({ campusKey: "GK", phone: "12345", body: "Please pray for this request." })).resolves.toEqual({
      ok: false,
      reason: "INVALID_PHONE",
    });
  });

  it("stores a private request, notifies the prayer head and keeps the body out of audit metadata", async () => {
    const result = await submitPrayerRequest({
      campusKey: "GK",
      name: "A Student",
      email: `qa-prayer-requester-${suffix}@example.com`,
      phone: "0803 123 4567",
      body: "Please pray for peace during my final-year project.",
      category: "ACADEMIC",
      submissionId: `qa-prayer-${suffix}-gk`,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    gkRequestId = result.requestId;

    const request = await gk.prayerRequest.findUniqueOrThrow({ where: { id: gkRequestId } });
    expect(request.body).toContain("final-year project");
    expect(request.campusId).toBe(gkCampusId);
    expect(request.phone).toBe("+2348031234567");
    expect(request.assignedUnitId).not.toBeNull();

    const notification = await gk.notification.findFirst({ where: { userId: headId, link: `/admin/prayer-requests/${gkRequestId}` } });
    expect(notification).not.toBeNull();

    const audit = await gk.auditLog.findFirst({ where: { entityType: "PrayerRequest", entityId: gkRequestId } });
    expect(audit).not.toBeNull();
    expect(JSON.stringify(audit?.after)).not.toContain("final-year project");
  });

  it("is idempotent for the same client submission id", async () => {
    const result = await submitPrayerRequest({
      campusKey: "GK",
      phone: "0803 123 4567",
      body: "A duplicate submission should not create a second record.",
      submissionId: `qa-prayer-${suffix}-gk`,
    });
    expect(result).toMatchObject({ ok: true, requestId: gkRequestId });
    expect(await gk.prayerRequest.count({ where: { submissionId: `qa-prayer-${suffix}-gk` } })).toBe(1);
  });

  it("scopes prayer access to the campus Prayer Unit Head", async () => {
    const access = await getPrayerAccess(head);
    expect(access.all).toBe(false);
    expect(access.campusKeys).toEqual(["GK"]);

    const visible = await listPrayerRequests(head, {});
    expect(visible.ok).toBe(true);
    if (visible.ok) expect(visible.items.some((item) => item.request.id === gkRequestId)).toBe(true);

    const forbidden = await listPrayerRequests(outsider, {});
    expect(forbidden.ok).toBe(false);
    await expect(getPrayerRequestForActor(outsider, gkRequestId)).resolves.toBeNull();
  });

  it("does not leak a Bosso request into the GK prayer workspace", async () => {
    const result = await submitPrayerRequest({
      campusKey: "BOSSO",
      phone: "0906 123 4567",
      body: "A Bosso-only private prayer request.",
      submissionId: `qa-prayer-${suffix}-bosso`,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    bossoRequestId = result.requestId;

    await expect(getPrayerRequestForActor(head, bossoRequestId)).resolves.toBeNull();
    const visible = await listPrayerRequests(head, {});
    if (visible.ok) expect(visible.items.some((item) => item.request.id === bossoRequestId)).toBe(false);
  });

  it("supports status changes, internal notes and assignment within the prayer team", async () => {
    await expect(updatePrayerRequestStatus({ actor: head, requestId: gkRequestId, status: "IN_PRAYER" })).resolves.toEqual({ ok: true });
    await expect(addPrayerRequestNote({ actor: head, requestId: gkRequestId, body: "Prayed with the team on Tuesday." })).resolves.toEqual({ ok: true });
    await expect(assignPrayerRequest({ actor: head, requestId: gkRequestId, assignedToId: teamMemberId })).resolves.toEqual({ ok: true });

    const request = await gk.prayerRequest.findUniqueOrThrow({ where: { id: gkRequestId }, include: { notes: true } });
    expect(request.status).toBe("IN_PRAYER");
    expect(request.assignedToId).toBe(teamMemberId);
    expect(request.notes[0]?.body).toContain("Tuesday");
  });

  it("reserves permanent deletion for the Super Administrator", async () => {
    await expect(deletePrayerRequest(head, gkRequestId)).resolves.toEqual({ ok: false, reason: "FORBIDDEN" });
    await expect(deletePrayerRequest(superAdmin, gkRequestId)).resolves.toEqual({ ok: true });
    await expect(gk.prayerRequest.findUnique({ where: { id: gkRequestId } })).resolves.toBeNull();
  });
});
