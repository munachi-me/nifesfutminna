import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import { todayInLagos } from "@/modules/birthdays/birthday.rules";
import { getMemberDashboardData } from "@/modules/dashboard/member-dashboard.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("member dashboard data", () => {
  const createdUserIds: string[] = [];
  let userId = "";
  let actor: Actor;

  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    const unit = await prisma.unit.findFirstOrThrow({ where: { campusId: campus.id, key: "PRAYER" } });
    const family = await prisma.campusFamily.findFirstOrThrow({ where: { campusId: campus.id, academicLevel: "400" } });
    const tag = await prisma.tag.findUniqueOrThrow({ where: { key: "PRESIDENT" } });
    const today = todayInLagos();
    const user = await prisma.user.create({
      data: {
        name: `QA Dashboard ${suffix}`,
        email: `qa-dashboard-${suffix}@example.com`,
        status: "ACTIVE",
        emailVerified: true,
        onboardingCompletedAt: new Date(),
        campusId: campus.id,
        gender: "MALE",
        department: "Computer Engineering",
        academicLevel: "400",
        birthdayDay: today.day,
        birthdayMonth: today.month,
        birthdayVisible: true,
        birthdayPublic: true,
      },
    });
    userId = user.id;
    createdUserIds.push(user.id);
    await Promise.all([
      prisma.userTag.create({ data: { userId: user.id, tagId: tag.id, campusId: campus.id } }),
      prisma.unitMembership.create({ data: { userId: user.id, unitId: unit.id, status: "ACTIVE", joinedAt: new Date() } }),
      prisma.familyMembership.create({ data: { userId: user.id, familyId: family.id, status: "ACTIVE", joinedAt: new Date() } }),
      prisma.notification.create({
        data: { userId: user.id, title: `Dashboard notification ${suffix}`, body: "Dashboard data regression", category: "SYSTEM", recipientContext: "MEMBER" },
      }),
    ]);
    actor = { id: user.id, status: "ACTIVE", campusId: campus.id, campusKey: "GK", assignments: [] };
  });

  afterAll(async () => {
    if (createdUserIds.length) {
      await prisma.birthdayOccurrence.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.notification.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.userTag.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.unitMembership.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.familyMembership.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  });

  it("loads every dashboard section for a member with a birthday today", async () => {
    const data = await getMemberDashboardData(actor);
    expect(data).not.toBeNull();
    expect(data!.user.id).toBe(userId);
    expect(data!.user.tags.some((tag) => tag.tag.key === "PRESIDENT")).toBe(true);
    expect(data!.user.unitMemberships).toHaveLength(1);
    expect(data!.user.familyMemberships).toHaveLength(1);
    expect(data!.birthdays.ownIsToday).toBe(true);
    expect(data!.celebration?.memberId).toBe(userId);
    expect(data!.birthdayPopup?.memberId).toBe(userId);
    expect(data!.unreadCount).toBe(1);
  });
});
