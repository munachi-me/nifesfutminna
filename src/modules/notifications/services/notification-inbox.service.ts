import type { Notification, Prisma, PrismaClient } from "@prisma/client";
import { allCampusPrismas, getCampusPrisma, prisma } from "@/lib/db/client";
import type { CampusKey } from "@/lib/db/campus-constants";
import type { Actor } from "@/lib/rbac/authorize";
import { isEffective } from "@/lib/rbac/authorize";
import type { NotificationContext } from "./notification.service";

export type NotificationReadFilter = "all" | "unread" | "read";

export const NOTIFICATION_PAGE_SIZE = 50;

export interface NotificationInboxQuery {
  context: NotificationContext;
  filter?: NotificationReadFilter;
  page?: number;
}

export type NotificationWithCampus = Notification & { campusKey: CampusKey };

export interface NotificationInboxCounts {
  total: number;
  unread: number;
  read: number;
  memberUnread: number;
  adminUnread: number;
}

function activeAssignments(actor: Actor) {
  return actor.assignments.filter((assignment) => isEffective(assignment) && assignment.permissions.length > 0);
}

/**
 * Admin notifications are visible only for the recipient's live scope. Campus
 * administrators see every admin notification in their campus; unit, family and
 * DCG officers see only notifications for their assigned resource. Unscoped
 * historical records fall back to SYSTEM and are visible to Super Administrators.
 */
export function adminNotificationScopeWhere(actor: Actor): Prisma.NotificationWhereInput {
  if (actor.isSuperAdmin) return { recipientContext: "ADMIN" };
  const assignments = activeAssignments(actor);
  const campusIds = [...new Set(assignments
    .filter((assignment) => assignment.scopeType === "CAMPUS" && assignment.campusId)
    .map((assignment) => assignment.campusId as string))];
  const unitIds = [...new Set(assignments
    .filter((assignment) => assignment.scopeType === "UNIT" && assignment.unitId)
    .map((assignment) => assignment.unitId as string))];
  const familyIds = [...new Set(assignments
    .filter((assignment) => assignment.scopeType === "FAMILY" && assignment.familyId)
    .map((assignment) => assignment.familyId as string))];
  const dcgGroupIds = [...new Set(assignments
    .filter((assignment) => assignment.scopeType === "DCG" && assignment.dcgGroupId)
    .map((assignment) => assignment.dcgGroupId as string))];

  const clauses: Prisma.NotificationWhereInput[] = [];
  if (campusIds.length) clauses.push({ scopeCampusId: { in: campusIds } });
  if (unitIds.length) clauses.push({ recipientScopeType: "UNIT", recipientScopeId: { in: unitIds } });
  if (familyIds.length) clauses.push({ recipientScopeType: "FAMILY", recipientScopeId: { in: familyIds } });
  if (dcgGroupIds.length) clauses.push({ recipientScopeType: "DCG", recipientScopeId: { in: dcgGroupIds } });
  if (assignments.some((assignment) => assignment.scopeType === "SYSTEM")) {
    clauses.push({ recipientScopeType: "SYSTEM" });
  }

  return {
    recipientContext: "ADMIN",
    ...(clauses.length ? { OR: clauses } : { id: "none" }),
  };
}

export function notificationWhereForActor(
  actor: Actor,
  { context, filter = "all" }: Pick<NotificationInboxQuery, "context" | "filter">,
): Prisma.NotificationWhereInput {
  const readWhere: Prisma.NotificationWhereInput =
    filter === "unread" ? { readAt: null } : filter === "read" ? { readAt: { not: null } } : {};
  if (context === "MEMBER") {
    return { userId: actor.id, recipientContext: "MEMBER", ...readWhere };
  }
  if (actor.isSuperAdmin) {
    return { recipientContext: "ADMIN", ...readWhere };
  }
  return { userId: actor.id, ...adminNotificationScopeWhere(actor), ...readWhere };
}

function notificationDatabases(actor: Actor): Array<{ key: CampusKey; db: PrismaClient }> {
  if (actor.isSuperAdmin) return [...allCampusPrismas()];
  return [{ key: actor.campusKey ?? "GK", db: actor.campusKey ? getCampusPrisma(actor.campusKey) : prisma }];
}

function rowKey(row: { campusKey: CampusKey; id: string }): string {
  return `${row.campusKey}:${row.id}`;
}


/** Authoritative unread count for one portal context and the actor's scope. */
export async function getUnreadNotificationCount(actor: Actor, context: NotificationContext): Promise<number> {
  const where = notificationWhereForActor(actor, { context, filter: "unread" });
  const counts = await Promise.all(notificationDatabases(actor).map(({ db }) => db.notification.count({ where })));
  return counts.reduce((total, count) => total + count, 0);
}

export async function getNotificationInbox(
  actor: Actor,
  { context, filter = "all", page = 1 }: NotificationInboxQuery,
) {
  const safePage = Math.max(1, Math.floor(page));
  const where = notificationWhereForActor(actor, { context, filter });
  const databases = notificationDatabases(actor);
  const take = safePage * NOTIFICATION_PAGE_SIZE;

  const memberUnreadWhere = notificationWhereForActor(actor, { context: "MEMBER", filter: "unread" });
  const adminUnreadWhere = notificationWhereForActor(actor, { context: "ADMIN", filter: "unread" });
  const contextWhere = notificationWhereForActor(actor, { context });
  const perCampus = await Promise.all(databases.map(async ({ key, db }) => {
    const [rows, filteredTotal, contextTotal, contextUnread, memberUnread, adminUnread] = await Promise.all([
      db.notification.findMany({ where, orderBy: { createdAt: "desc" }, take }),
      db.notification.count({ where }),
      db.notification.count({ where: contextWhere }),
      db.notification.count({ where: { ...contextWhere, readAt: null } }),
      db.notification.count({ where: memberUnreadWhere }),
      db.notification.count({ where: adminUnreadWhere }),
    ]);
    return {
      rows: rows.map((row) => ({ ...row, campusKey: key })),
      total: filteredTotal,
      contextTotal,
      contextUnread,
      memberUnread,
      adminUnread,
    };
  }));

  const seen = new Set<string>();
  const merged = perCampus
    .flatMap((campus) => campus.rows)
    .filter((row) => {
      const key = rowKey(row);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const total = perCampus.reduce((sum, campus) => sum + campus.total, 0);
  const start = (safePage - 1) * NOTIFICATION_PAGE_SIZE;
  const contextTotal = perCampus.reduce((sum, campus) => sum + campus.contextTotal, 0);
  const contextUnread = perCampus.reduce((sum, campus) => sum + campus.contextUnread, 0);
  const unread = contextUnread;
  return {
    notifications: merged.slice(start, start + NOTIFICATION_PAGE_SIZE) as NotificationWithCampus[],
    total,
    unread,
    page: safePage,
    pageCount: Math.max(1, Math.ceil(total / NOTIFICATION_PAGE_SIZE)),
    counts: {
      total: contextTotal,
      unread: contextUnread,
      read: Math.max(0, contextTotal - contextUnread),
      memberUnread: perCampus.reduce((sum, campus) => sum + campus.memberUnread, 0),
      adminUnread: perCampus.reduce((sum, campus) => sum + campus.adminUnread, 0),
    },
  };
}

function targetDatabases(actor: Actor, campusKey?: CampusKey | null) {
  if (!actor.isSuperAdmin) return notificationDatabases(actor);
  if (campusKey) return [{ key: campusKey, db: getCampusPrisma(campusKey) }];
  return allCampusPrismas();
}


export async function markNotificationRead(
  actor: Actor,
  notificationId: string,
  context: NotificationContext,
  campusKey?: CampusKey | null,
): Promise<{ updated: number }> {
  const results = await Promise.all(targetDatabases(actor, campusKey).map(({ db }) =>
    db.notification.updateMany({
      where: {
        id: notificationId,
        userId: actor.id,
        ...(context === "MEMBER"
          ? { recipientContext: "MEMBER" }
          : adminNotificationScopeWhere(actor)),
        readAt: null,
      },
      data: { readAt: new Date() },
    }),
  ));
  return { updated: results.reduce((sum, result) => sum + result.count, 0) };
}

export async function markNotificationUnread(
  actor: Actor,
  notificationId: string,
  context: NotificationContext,
  campusKey?: CampusKey | null,
): Promise<{ updated: number }> {
  const results = await Promise.all(targetDatabases(actor, campusKey).map(({ db }) =>
    db.notification.updateMany({
      where: {
        id: notificationId,
        userId: actor.id,
        ...(context === "MEMBER"
          ? { recipientContext: "MEMBER" }
          : adminNotificationScopeWhere(actor)),
      },
      data: { readAt: null },
    }),
  ));
  return { updated: results.reduce((sum, result) => sum + result.count, 0) };
}

export async function markAllNotificationsRead(
  actor: Actor,
  context: NotificationContext,
  campusKey?: CampusKey | null,
): Promise<{ updated: number }> {
  const results = await Promise.all(targetDatabases(actor, campusKey).map(({ db }) =>
    db.notification.updateMany({
      where: {
        userId: actor.id,
        ...(context === "MEMBER"
          ? { recipientContext: "MEMBER" }
          : adminNotificationScopeWhere(actor)),
        readAt: null,
      },
      data: { readAt: new Date() },
    }),
  ));
  return { updated: results.reduce((sum, result) => sum + result.count, 0) };
}
