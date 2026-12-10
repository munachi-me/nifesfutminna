import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "@/lib/rbac/authorize";
import { DEFAULT_ROLE_PERMISSIONS, type RoleKey } from "@/lib/rbac/permissions";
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
  let bossoCampusId = "";
  let prayerUnitId = "";
  let otherUnitId = "";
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
    const [campus, bossoCampus] = await Promise.all([
      gk.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      bosso.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
    ]);
    gkCampusId = campus.id;
    bossoCampusId = bossoCampus.id;
    const prayerUnit = await gk.unit.findFirstOrThrow({ where: { campusId: gkCampusId, key: "PRAYER" } });
    prayerUnitId = prayerUnit.id;
    otherUnitId = (await gk.unit.findFirstOrThrow({ where: { campusId: gkCampusId, key: { not: "PRAYER" } } })).id;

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

  it("does not require a campus and stores the request in the shared prayer store", async () => {
    const result = await submitPrayerRequest({ phone: "08031234567", body: "Please pray for this request.", submissionId: `qa-prayer-${suffix}-shared` });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const request = await gk.prayerRequest.findUniqueOrThrow({ where: { id: result.requestId } });
    expect(request.campusId).toBeNull();
    expect(request.assignedUnitId).toBeNull();
    gkRequestId = result.requestId;
  });

  it("requires a valid phone number for follow-up", async () => {
    await expect(submitPrayerRequest({ body: "Please pray for this request." })).resolves.toEqual({
      ok: false,
      reason: "INVALID_PHONE",
    });
    await expect(submitPrayerRequest({ phone: "12345", body: "Please pray for this request." })).resolves.toEqual({
      ok: false,
      reason: "INVALID_PHONE",
    });
  });

  it("stores a private request, notifies the prayer head and keeps the body out of audit metadata", async () => {
    const result = await submitPrayerRequest({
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
    expect(request.campusId).toBeNull();
    expect(request.phone).toBe("+2348031234567");
    expect(request.assignedUnitId).toBeNull();

    const notification = await gk.notification.findFirst({ where: { userId: headId, link: { startsWith: `/admin/prayer-requests/${gkRequestId}` } } });
    expect(notification).not.toBeNull();

    const audit = await gk.auditLog.findFirst({ where: { entityType: "PrayerRequest", entityId: gkRequestId } });
    expect(audit).not.toBeNull();
    expect(JSON.stringify(audit?.after)).not.toContain("final-year project");
  });

  it("is idempotent for the same client submission id", async () => {
    const result = await submitPrayerRequest({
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

  it("grants prayer management to President, Vice-President and General Secretary, but not AGS", async () => {
    const actorFor = (roleKey: RoleKey, campusId = gkCampusId): Actor => ({
      id: `qa-${roleKey}`,
      status: "ACTIVE",
      campusId,
      assignments: [{
        roleId: `qa-${roleKey}`,
        roleKey,
        scopeType: "CAMPUS",
        campusId,
        permissions: DEFAULT_ROLE_PERMISSIONS[roleKey],
      }],
    });

    for (const roleKey of ["CAMPUS_PRESIDENT", "CAMPUS_VICE_PRESIDENT", "CAMPUS_GENERAL_SECRETARY"] as const) {
      const access = await getPrayerAccess(actorFor(roleKey));
      expect(access).toEqual({ all: false, campusKeys: ["GK"] });
      const visible = await listPrayerRequests(actorFor(roleKey), {});
      expect(visible.ok).toBe(true);
      if (visible.ok) expect(visible.items.some((item) => item.request.id === gkRequestId)).toBe(true);
    }

    await expect(getPrayerAccess(actorFor("CAMPUS_AGS"))).resolves.toEqual({ all: false, campusKeys: [] });
    await expect(listPrayerRequests(actorFor("CAMPUS_AGS"), {})).resolves.toEqual({ ok: false, reason: "FORBIDDEN" });
  });

  it("allows the Prayer Cord through the unit-scoped permission without granting other unit heads access", async () => {
    const prayerCord: Actor = {
      id: "qa-prayer-cord",
      status: "ACTIVE",
      campusId: gkCampusId,
      assignments: [{
        roleId: "qa-prayer-cord",
        roleKey: "UNIT_HEAD",
        scopeType: "UNIT",
        unitId: prayerUnitId,
        permissions: DEFAULT_ROLE_PERMISSIONS.UNIT_HEAD,
      }],
    };
    const otherUnitHead: Actor = {
      ...prayerCord,
      id: "qa-other-unit-head",
      assignments: [{ ...prayerCord.assignments[0]!, unitId: otherUnitId }],
    };
    const familyHead: Actor = {
      id: "qa-family-head",
      status: "ACTIVE",
      campusId: gkCampusId,
      assignments: [{
        roleId: "qa-family-head",
        roleKey: "FAMILY_HEAD",
        scopeType: "FAMILY",
        familyId: "qa-family",
        permissions: DEFAULT_ROLE_PERMISSIONS.FAMILY_HEAD,
      }],
    };
    const member: Actor = { id: "qa-member", status: "ACTIVE", campusId: gkCampusId, assignments: [] };

    await expect(getPrayerAccess(prayerCord)).resolves.toEqual({ all: false, campusKeys: ["GK"] });
    await expect(getPrayerAccess(otherUnitHead)).resolves.toEqual({ all: false, campusKeys: [] });
    await expect(getPrayerAccess(familyHead)).resolves.toEqual({ all: false, campusKeys: [] });
    await expect(getPrayerAccess(member)).resolves.toEqual({ all: false, campusKeys: [] });
    await expect(getPrayerRequestForActor(otherUnitHead, gkRequestId)).resolves.toBeNull();
    await expect(getPrayerRequestForActor(familyHead, gkRequestId)).resolves.toBeNull();
    await expect(getPrayerRequestForActor(member, gkRequestId)).resolves.toBeNull();
  });

  it("blocks cross-campus access, revoked assignments and inactive administrators", async () => {
    const bossoPresident: Actor = {
      id: "qa-bosso-president",
      status: "ACTIVE",
      campusId: bossoCampusId,
      assignments: [{
        roleId: "qa-bosso-president",
        roleKey: "CAMPUS_PRESIDENT",
        scopeType: "CAMPUS",
        campusId: bossoCampusId,
        permissions: DEFAULT_ROLE_PERMISSIONS.CAMPUS_PRESIDENT,
      }],
    };
    const revokedPresident: Actor = {
      id: "qa-revoked-president",
      status: "ACTIVE",
      campusId: gkCampusId,
      assignments: [{
        roleId: "qa-revoked-president",
        roleKey: "CAMPUS_PRESIDENT",
        scopeType: "CAMPUS",
        campusId: gkCampusId,
        permissions: DEFAULT_ROLE_PERMISSIONS.CAMPUS_PRESIDENT,
        effectiveUntil: new Date(Date.now() - 60_000),
      }],
    };
    const inactivePresident: Actor = { ...revokedPresident, id: "qa-inactive", status: "SUSPENDED", assignments: [{
      ...revokedPresident.assignments[0]!,
      effectiveUntil: null,
    }] };

    await expect(getPrayerAccess(bossoPresident)).resolves.toEqual({ all: false, campusKeys: ["BOSSO"] });
    await expect(getPrayerRequestForActor(bossoPresident, gkRequestId)).resolves.not.toBeNull();
    const bossoView = await listPrayerRequests(bossoPresident, {});
    if (bossoView.ok) expect(bossoView.items.some((item) => item.request.id === gkRequestId)).toBe(true);

    await expect(getPrayerAccess(revokedPresident)).resolves.toEqual({ all: false, campusKeys: [] });
    await expect(getPrayerAccess(inactivePresident)).resolves.toEqual({ all: false, campusKeys: [] });
  });

  it("shares a legacy Bosso prayer request with the GK prayer team", async () => {
    const created = await bosso.prayerRequest.create({
      data: {
        phone: "0906 123 4567",
        body: "A legacy Bosso private prayer request.",
        submissionId: `qa-prayer-${suffix}-bosso`,
        campusId: bossoCampusId,
      },
    });
    bossoRequestId = created.id;

    const found = await getPrayerRequestForActor(head, bossoRequestId, "BOSSO");
    expect(found?.key).toBe("BOSSO");
    const visible = await listPrayerRequests(head, {});
    if (visible.ok) expect(visible.items.some((item) => item.request.id === bossoRequestId)).toBe(true);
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
