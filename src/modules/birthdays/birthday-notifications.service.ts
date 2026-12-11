import type { Prisma, PrismaClient } from "@prisma/client";
import { getCampusPrisma, type CampusKey } from "@/lib/db/client";
import { runWithCampus } from "@/lib/db/campus-context";
import { notify } from "@/modules/notifications/services/notification.service";
import {
  birthdayAdminDedupeKey,
  birthdayCommunityDedupeKey,
  birthdayMatchesDate,
  birthdaySelfDedupeKey,
  isValidBirthday,
  todayInLagos,
} from "./birthday.rules";

const NOTIFY_SELECT = {
  id: true,
  name: true,
  gender: true,
  campusId: true,
  academicLevel: true,
  birthdayDay: true,
  birthdayMonth: true,
  birthdayVisible: true,
  unitMemberships: { where: { status: "ACTIVE" as const }, select: { unitId: true } },
  familyMemberships: { where: { status: "ACTIVE" as const }, select: { familyId: true } },
  dcgMemberships: { where: { status: "ACTIVE" as const }, select: { dcgGroupId: true } },
} satisfies Prisma.UserSelect;

type BirthdayNotifyRow = Prisma.UserGetPayload<{ select: typeof NOTIFY_SELECT }>;

type AdminAssignment = Prisma.RoleAssignmentGetPayload<{
  select: {
    userId: true;
    scopeType: true;
    campusId: true;
    unitId: true;
    familyId: true;
    dcgGroupId: true;
    genderScope: true;
    role: { select: { rolePerms: { select: { permission: { select: { key: true } } } } } };
  };
}>;

function birthdayOf(row: BirthdayNotifyRow) {
  if (row.birthdayDay === null || row.birthdayMonth === null) return null;
  return isValidBirthday(row.birthdayDay, row.birthdayMonth)
    ? { day: row.birthdayDay, month: row.birthdayMonth }
    : null;
}

function nameList(rows: BirthdayNotifyRow[]): string {
  return rows.map((row) => `${row.name}${row.academicLevel ? ` (${row.academicLevel}L)` : ""}`).join(", ");
}

function assignmentCanSee(assignment: AdminAssignment, row: BirthdayNotifyRow): boolean {
  if (assignment.genderScope && assignment.genderScope !== row.gender) return false;
  const permissions = new Set(assignment.role.rolePerms.map((entry) => entry.permission.key));
  const general = permissions.has("members:read");
  const genderSpecific =
    row.gender === "MALE"
      ? permissions.has("members:read.brothers")
      : row.gender === "FEMALE"
        ? permissions.has("members:read.sisters")
        : false;
  if (!general && !genderSpecific) return false;

  switch (assignment.scopeType) {
    case "SYSTEM":
      return true;
    case "CAMPUS":
      return assignment.campusId === row.campusId;
    case "UNIT":
      return Boolean(assignment.unitId && row.unitMemberships.some((membership) => membership.unitId === assignment.unitId));
    case "FAMILY":
      return Boolean(assignment.familyId && row.familyMemberships.some((membership) => membership.familyId === assignment.familyId));
    case "DCG":
      return Boolean(assignment.dcgGroupId && row.dcgMemberships.some((membership) => membership.dcgGroupId === assignment.dcgGroupId));
    default:
      return false;
  }
}

function notificationScope(assignment: AdminAssignment): { type: "CAMPUS" | "UNIT" | "FAMILY" | "DCG" | "SYSTEM"; id: string | null } {
  switch (assignment.scopeType) {
    case "CAMPUS":
      return { type: "CAMPUS", id: assignment.campusId };
    case "UNIT":
      return { type: "UNIT", id: assignment.unitId };
    case "FAMILY":
      return { type: "FAMILY", id: assignment.familyId };
    case "DCG":
      return { type: "DCG", id: assignment.dcgGroupId };
    default:
      return { type: "SYSTEM", id: null };
  }
}

async function activeMemberIds(db: PrismaClient, campusId: string, exclude: string[]): Promise<string[]> {
  const users = await db.user.findMany({
    where: {
      campusId,
      status: "ACTIVE",
      emailVerified: true,
      anonymizedAt: null,
      ...(exclude.length ? { id: { notIn: exclude } } : {}),
    },
    select: { id: true },
  });
  return users.map((user) => user.id);
}

export async function sendBirthdayNotificationsForCampus(campusKey: CampusKey, now = new Date()) {
  return runWithCampus(campusKey, async () => {
    const db = getCampusPrisma(campusKey);
    const campus = await db.campus.findUnique({ where: { key: campusKey }, select: { id: true, name: true } });
    if (!campus) return { campus: campusKey, self: 0, community: 0, admin: 0 };

    const today = todayInLagos(now);
    const rows = await db.user.findMany({
      where: {
        campusId: campus.id,
        status: "ACTIVE",
        emailVerified: true,
        anonymizedAt: null,
        birthdayMonth: today.month,
        birthdayDay: { not: null },
      },
      select: NOTIFY_SELECT,
    });
    const birthdayRows = rows.filter((row) => {
      const birthday = birthdayOf(row);
      return birthday ? birthdayMatchesDate(birthday, today) : false;
    });
    if (birthdayRows.length === 0) return { campus: campusKey, self: 0, community: 0, admin: 0 };

    let self = 0;
    for (const row of birthdayRows) {
      await notify({
        userId: row.id,
        title: `Happy Birthday, ${row.name.split(" ")[0]}! 🎉`,
        body: "The NIFES FUTMinna family celebrates you today. May this new year be filled with grace, strength and joy.",
        category: "BIRTHDAY",
        context: "MEMBER",
        link: "/birthdays",
        email: true,
        dedupeKey: birthdaySelfDedupeKey(row.id, today),
      }).catch(() => undefined);
      self += 1;
    }

    const visibleBirthdays = birthdayRows.filter((row) => row.birthdayVisible);
    const allBirthdayIds = birthdayRows.map((row) => row.id);
    let community = 0;
    if (visibleBirthdays.length > 0) {
      const recipients = await activeMemberIds(db, campus.id, allBirthdayIds);
      const title = visibleBirthdays.length === 1 ? "Today's birthday" : "Today's birthdays";
      const body = `Celebrate with ${nameList(visibleBirthdays)} today.`;
      for (let index = 0; index < recipients.length; index += 50) {
        const chunk = recipients.slice(index, index + 50);
        await Promise.all(
          chunk.map((userId) =>
            notify({
              userId,
              title,
              body,
              category: "BIRTHDAY",
              context: "MEMBER",
              link: "/birthdays",
              dedupeKey: birthdayCommunityDedupeKey(userId, today),
            }).catch(() => undefined),
          ),
        );
        community += chunk.length;
      }
    }

    let admin = 0;
    const adminAssignments = await db.roleAssignment.findMany({
      where: {
        effectiveFrom: { lte: now },
        OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }],
        user: { status: "ACTIVE", emailVerified: true, anonymizedAt: null },
        role: {
          rolePerms: {
            some: { permission: { key: { in: ["members:read", "members:read.brothers", "members:read.sisters"] } } },
          },
        },
      },
      select: {
        userId: true,
        scopeType: true,
        campusId: true,
        unitId: true,
        familyId: true,
        dcgGroupId: true,
        genderScope: true,
        role: { select: { rolePerms: { select: { permission: { select: { key: true } } } } } },
      },
    });

    if (visibleBirthdays.length > 0) {
      const byAdmin = new Map<string, { assignment: AdminAssignment; rows: BirthdayNotifyRow[] }>();
      for (const row of visibleBirthdays) {
        for (const assignment of adminAssignments) {
          if (!assignmentCanSee(assignment, row)) continue;
          const existing = byAdmin.get(assignment.userId);
          if (existing) {
            if (!existing.rows.some((entry) => entry.id === row.id)) existing.rows.push(row);
          } else {
            byAdmin.set(assignment.userId, { assignment, rows: [row] });
          }
        }
      }

      for (const [userId, entry] of byAdmin) {
        const scope = notificationScope(entry.assignment);
        await notify({
          userId,
          title: "Birthdays in your scope today",
          body: `Today: ${nameList(entry.rows)}.`,
          category: "BIRTHDAY",
          context: "ADMIN",
          scope: { type: scope.type, id: scope.id, campusId: campus.id },
          link: "/admin/birthdays",
          dedupeKey: birthdayAdminDedupeKey(userId, today),
        }).catch(() => undefined);
        admin += 1;
      }
    }

    return { campus: campusKey, self, community, admin };
  });
}
