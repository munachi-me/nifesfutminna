import { prisma } from "@/lib/db/client";
import { withPrismaDiagnostics } from "@/lib/db/diagnostics";
import type { Actor } from "@/lib/rbac/authorize";
import { listAnnouncementsForMember } from "@/modules/announcements/announcement.service";
import { getAttendanceKpi } from "@/modules/attendance/attendance-kpi.service";
import { getMemberBirthdayView } from "@/modules/birthdays/birthday.service";
import { claimBirthdayPopup, getOwnBirthdayCelebration } from "@/modules/birthdays/birthday-celebration.service";
import { listExitRequestsForMember } from "@/modules/membership-exit/exit.service";
import { getUnreadNotificationCount } from "@/modules/notifications/services/notification-inbox.service";

export async function getMemberDashboardData(actor: Actor) {
  const context = { actorId: actor.id, campusKey: actor.campusKey ?? undefined };
  const user = await withPrismaDiagnostics(
    "dashboard.member-profile",
    () =>
      prisma.user.findUnique({
        where: { id: actor.id },
        include: {
          campus: true,
          unitMemberships: { where: { status: "ACTIVE" }, include: { unit: true }, orderBy: { joinedAt: "asc" } },
          familyMemberships: {
            where: { status: "ACTIVE" },
            include: { family: { include: { identity: true, campus: true } } },
          },
          dcgMemberships: { include: { dcgGroup: true } },
          tags: { include: { tag: true, campus: { select: { key: true } }, unit: true, family: { include: { identity: true } } } },
          familyApplications: { where: { status: "PENDING" }, include: { family: { include: { identity: true } } } },
          unitApplications: { where: { status: "PENDING" }, include: { unit: true } },
        },
      }),
    context,
  );
  if (!user) return null;

  const unitIds = user.unitMemberships.map((membership) => membership.unitId);
  const familyIds = user.familyMemberships.map((membership) => membership.familyId);
  const activeDcgMemberships = user.dcgMemberships.filter((membership) => membership.status === "ACTIVE");
  const dcgIds = activeDcgMemberships.map((membership) => membership.dcgGroupId);

  const [programs, announcements, unreadCount, attendance, exitRequests, birthdays] = await Promise.all([
    withPrismaDiagnostics(
      "dashboard.programs",
      () =>
        prisma.program.findMany({
          where: {
            status: { in: ["SCHEDULED", "ONGOING"] },
            startsAt: { gte: new Date() },
            OR: [
              { scope: "BOTH_CAMPUSES" },
              { scope: "CAMPUS" },
              { scope: "UNIT", unitId: { in: unitIds.length ? unitIds : ["none"] } },
              { scope: "FAMILY", familyId: { in: familyIds.length ? familyIds : ["none"] } },
              { scope: "DCG", dcgGroupId: { in: dcgIds.length ? dcgIds : ["none"] } },
            ],
          },
          include: {
            campus: true,
            sessions: { include: { campus: true }, orderBy: { startsAt: "asc" } },
            unit: true,
            family: { include: { identity: true } },
            dcgGroup: true,
          },
          orderBy: { startsAt: "asc" },
          take: 5,
        }),
      context,
    ),
    withPrismaDiagnostics("dashboard.announcements", () => listAnnouncementsForMember(actor.id), context),
    withPrismaDiagnostics("dashboard.notifications", () => getUnreadNotificationCount(actor, "MEMBER"), context),
    withPrismaDiagnostics("dashboard.attendance", () => getAttendanceKpi(actor.id), context),
    withPrismaDiagnostics("dashboard.exit-requests", () => listExitRequestsForMember(actor), context),
    withPrismaDiagnostics("dashboard.birthdays", () => getMemberBirthdayView(actor), context),
  ]);

  const celebration = birthdays.ownIsToday
    ? await withPrismaDiagnostics("dashboard.birthday-celebration", () => getOwnBirthdayCelebration(actor), context)
    : null;
  const birthdayPopup = celebration
    ? await withPrismaDiagnostics("dashboard.birthday-popup", () => claimBirthdayPopup(actor, celebration), context)
    : null;

  return {
    user,
    activeDcgMemberships,
    programs,
    announcements,
    unreadCount,
    attendance,
    exitRequests,
    birthdays,
    celebration,
    birthdayPopup,
  };
}
