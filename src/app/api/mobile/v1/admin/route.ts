import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import { hasAdministrativeAssignment, isEffective } from "@/lib/rbac/authorize";
import { listActiveAdminPositionsForUser } from "@/modules/administration/admin-positions";
import { listSessionsForActor } from "@/modules/attendance/attendance.service";
import {
  isMobileResponse,
  mobileError,
  mobileJson,
  requireMobileActor,
} from "@/lib/api/mobile";
import type { MobileAdminOverview } from "@nifes/contracts";

function permissionScope(actor: Actor, permission: string) {
  const scopes = actor.assignments.filter(
    (assignment) => isEffective(assignment) && assignment.permissions.includes(permission as never),
  );
  return {
    all: scopes.some((scope) => scope.scopeType === "SYSTEM"),
    campusIds: scopes.filter((scope) => scope.scopeType === "CAMPUS" && scope.campusId).map((scope) => scope.campusId as string),
    unitIds: scopes.filter((scope) => scope.scopeType === "UNIT" && scope.unitId).map((scope) => scope.unitId as string),
    familyIds: scopes.filter((scope) => scope.scopeType === "FAMILY" && scope.familyId).map((scope) => scope.familyId as string),
  };
}

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  if (!hasAdministrativeAssignment(session.actor)) return mobileError("FORBIDDEN", 403);

  const unitScope = permissionScope(session.actor, "units:membership.decide");
  const familyScope = permissionScope(session.actor, "families:membership.decide");
  const [positions, unitApplications, familyApplications, sessions] = await Promise.all([
    listActiveAdminPositionsForUser(session.actor.id),
    unitScope.all
      ? prisma.unitMembershipApplication.findMany({
          where: { status: "PENDING" },
          include: { user: { select: { name: true } }, unit: { select: { name: true } } },
          orderBy: { createdAt: "asc" },
          take: 25,
        })
      : unitScope.campusIds.length || unitScope.unitIds.length
        ? prisma.unitMembershipApplication.findMany({
            where: {
              status: "PENDING",
              OR: [
                ...(unitScope.unitIds.length ? [{ unitId: { in: unitScope.unitIds } }] : []),
                ...(unitScope.campusIds.length ? [{ unit: { campusId: { in: unitScope.campusIds } } }] : []),
              ],
            },
            include: { user: { select: { name: true } }, unit: { select: { name: true } } },
            orderBy: { createdAt: "asc" },
            take: 25,
          })
        : [],
    familyScope.all
      ? prisma.familyMembershipApplication.findMany({
          where: { status: "PENDING" },
          include: { user: { select: { name: true } }, family: { include: { identity: { select: { name: true } } } } },
          orderBy: { createdAt: "asc" },
          take: 25,
        })
      : familyScope.campusIds.length || familyScope.familyIds.length
        ? prisma.familyMembershipApplication.findMany({
            where: {
              status: "PENDING",
              OR: [
                ...(familyScope.familyIds.length ? [{ familyId: { in: familyScope.familyIds } }] : []),
                ...(familyScope.campusIds.length ? [{ family: { campusId: { in: familyScope.campusIds } } }] : []),
              ],
            },
            include: { user: { select: { name: true } }, family: { include: { identity: { select: { name: true } } } } },
            orderBy: { createdAt: "asc" },
            take: 25,
          })
        : [],
    listSessionsForActor(session.actor, { campusId: session.actor.campusId }),
  ]);

  const response: MobileAdminOverview = {
    positions: positions.map((position) => ({
      assignmentId: position.assignmentId,
      label: position.label,
      scopeType: position.scopeType,
      campusKey: position.campusKey ?? null,
    })),
    pendingUnitApplications: unitApplications.map((application) => ({
      id: application.id,
      memberName: application.user.name,
      unitName: application.unit.name,
      createdAt: application.createdAt.toISOString(),
    })),
    pendingFamilyApplications: familyApplications.map((application) => ({
      id: application.id,
      memberName: application.user.name,
      familyName: application.family.identity.name,
      createdAt: application.createdAt.toISOString(),
    })),
    upcomingAttendanceSessions: sessions
      .filter((attendanceSession) => attendanceSession.status === "OPEN")
      .slice(0, 10)
      .map((attendanceSession) => ({
        id: attendanceSession.id,
        title: attendanceSession.title ?? "Attendance session",
        status: attendanceSession.status,
        windowStart: attendanceSession.windowStart.toISOString(),
        windowEnd: attendanceSession.windowEnd.toISOString(),
      })),
  };
  return mobileJson(response);
}
