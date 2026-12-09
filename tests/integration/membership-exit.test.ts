import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import { decideMembershipExit, requestMembershipExit, withdrawMembershipExit } from "@/modules/membership-exit/exit.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("membership exit requests", () => {
  let campusId = "";
  let unitId = "";
  let memberId = "";
  let reviewerId = "";
  let membershipId = "";
  let requestId = "";

  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    campusId = campus.id;
    const [unit, member, reviewer] = await Promise.all([
      prisma.unit.create({ data: { campusId, key: `QA_EXIT_${suffix}`, name: `QA Exit Unit ${suffix}`, headDesignation: "QA Exit Cord" } }),
      prisma.user.create({ data: { name: `QA Exit Member ${suffix}`, email: `qa-exit-member-${suffix}@example.com`, campusId, academicLevel: "300", emailVerified: true } }),
      prisma.user.create({ data: { name: `QA Exit Reviewer ${suffix}`, email: `qa-exit-reviewer-${suffix}@example.com`, campusId, academicLevel: "500", emailVerified: true } }),
    ]);
    unitId = unit.id;
    memberId = member.id;
    reviewerId = reviewer.id;
    const membership = await prisma.unitMembership.create({ data: { unitId, userId: memberId } });
    membershipId = membership.id;
  });

  afterAll(async () => {
    if (requestId) await prisma.membershipExitRequest.deleteMany({ where: { id: requestId } });
    await prisma.unitMembership.deleteMany({ where: { id: membershipId } });
    await prisma.unit.deleteMany({ where: { id: unitId } });
    await prisma.user.deleteMany({ where: { id: { in: [memberId, reviewerId] } } });
  });

  function memberActor(): Actor {
    return { id: memberId, status: "ACTIVE", gender: "MALE", campusId, campusKey: "GK", assignments: [], tags: [] };
  }

  function reviewerActor(): Actor {
    return {
      id: reviewerId,
      status: "ACTIVE",
      gender: "MALE",
      campusId,
      campusKey: "GK",
      assignments: [{
        roleId: "qa-reviewer",
        roleKey: "CAMPUS_PRESIDENT",
        scopeType: "CAMPUS",
        campusId,
        unitId: null,
        familyId: null,
        dcgGroupId: null,
        genderScope: null,
        effectiveFrom: new Date(0),
        effectiveUntil: null,
        permissions: ["units:membership.decide"],
      }],
      tags: [],
    };
  }

  it("rejects a request for a membership the member does not own", async () => {
    const result = await requestMembershipExit(memberActor(), { membershipType: "UNIT", membershipId: "not-mine" });
    expect(result).toEqual({ ok: false, reason: "NOT_FOUND" });
  });

  it("creates a pending request and prevents duplicates", async () => {
    const created = await requestMembershipExit(memberActor(), { membershipType: "UNIT", membershipId, reason: "Moving on" });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error("Expected a created request");
    requestId = created.requestId;

    const duplicate = await requestMembershipExit(memberActor(), { membershipType: "UNIT", membershipId });
    expect(duplicate).toEqual({ ok: false, reason: "DUPLICATE_PENDING" });
  });

  it("refuses a decision from the requester", async () => {
    const result = await decideMembershipExit({ actor: memberActor(), requestId, decision: "APPROVED" });
    expect(result).toEqual({ ok: false, reason: "SELF_DECISION" });
  });

  it("allows the member to withdraw a pending request", async () => {
    const withdrawn = await withdrawMembershipExit(memberActor(), requestId);
    expect(withdrawn.ok).toBe(true);
    const row = await prisma.membershipExitRequest.findUniqueOrThrow({ where: { id: requestId } });
    expect(row.status).toBe("WITHDRAWN");
  });

  it("approves a re-requested exit and ends the unit membership", async () => {
    const created = await requestMembershipExit(memberActor(), { membershipType: "UNIT", membershipId });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error("Expected a created request");
    requestId = created.requestId;

    const decided = await decideMembershipExit({ actor: reviewerActor(), requestId, decision: "APPROVED", reason: "Approved" });
    expect(decided.ok).toBe(true);

    const [request, membership] = await Promise.all([
      prisma.membershipExitRequest.findUniqueOrThrow({ where: { id: requestId } }),
      prisma.unitMembership.findUniqueOrThrow({ where: { id: membershipId } }),
    ]);
    expect(request.status).toBe("APPROVED");
    expect(membership.status).toBe("LEFT");
  });
});
