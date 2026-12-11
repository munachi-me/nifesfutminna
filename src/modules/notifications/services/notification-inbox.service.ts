import type { Notification, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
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

export function notificationRecipientWhere(actor: Actor, context: NotificationContext): Prisma.NotificationWhereInput {
  if (context === "MEMBER") return { userId: actor.id, recipientContext: "MEMBER" };
  if (actor.isSuperAdmin) return { recipientContext: "ADMIN" };
  return { userId: actor.id, ...adminNotificationScopeWhere(actor) };
}

export function notificationWhereForActor(
  actor: Actor,
  { context, filter = "all" }: Pick<NotificationInboxQuery, "context" | "filter">,
): Prisma.NotificationWhereInput {
  const readWhere: Prisma.NotificationWhereInput =
    filter === "unread" ? { readAt: null } : filter === "read" ? { readAt: { not: null } } : {};
  return { ...notificationRecipientWhere(actor, context), ...readWhere };
}

async function campusKeysById(): Promise<Map<string, CampusKey>> {
  const campuses = await prisma.campus.findMany({ select: { id: true, key: true } });
  return new Map(campuses.map((campus) => [campus.id, campus.key === "BOSSO" ? "BOSSO" : "GK"]));
}

/** Authoritative unread count for one portal context and the actor's scope. */
export async function getUnreadNotificationCount(actor: Actor, context: NotificationContext): Promise<number> {
  const where = notificationWhereForActor(actor, { context, filter: "unread" });
  return prisma.notification.count({ where });
}

export async function getNotificationInbox(
  actor: Actor,
  { context, filter = "all", page = 1 }: NotificationInboxQuery,
) {
  const safePage = Math.max(1, Math.floor(page));
  const where = notificationWhereForActor(actor, { context, filter });
  const take = safePage * NOTIFICATION_PAGE_SIZE;
  const memberUnreadWhere = notificationWhereForActor(actor, { context: "MEMBER", filter: "unread" });
  const adminUnreadWhere = notificationWhereForActor(actor, { context: "ADMIN", filter: "unread" });
  const contextWhere = notificationWhereForActor(actor, { context });
  const [rows, total, contextTotal, contextUnread, memberUnread, adminUnread, keys] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, take }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: contextWhere }),
    prisma.notification.count({ where: { ...contextWhere, readAt: null } }),
    prisma.notification.count({ where: memberUnreadWhere }),
    prisma.notification.count({ where: adminUnreadWhere }),
    campusKeysById(),
  ]);
  const start = (safePage - 1) * NOTIFICATION_PAGE_SIZE;
  return {
    notifications: rows.slice(start, start + NOTIFICATION_PAGE_SIZE).map((row) => ({
      ...row,
      campusKey: (row.scopeCampusId ? keys.get(row.scopeCampusId) : undefined) ?? actor.campusKey ?? "GK",
    })) as NotificationWithCampus[],
    total,
    unread: contextUnread,
    page: safePage,
    pageCount: Math.max(1, Math.ceil(total / NOTIFICATION_PAGE_SIZE)),
    counts: {
      total: contextTotal,
      unread: contextUnread,
      read: Math.max(0, contextTotal - contextUnread),
      memberUnread,
      adminUnread,
    },
  };
}

export async function markNotificationRead(
  actor: Actor,
  notificationId: string,
  context: NotificationContext,
  campusKey?: CampusKey | null,
): Promise<{ updated: number }> {
  const result = await prisma.notification.updateMany({
    where: {
      id: notificationId,
      ...notificationRecipientWhere(actor, context),
      ...(campusKey ? { scopeCampusId: (await prisma.campus.findUnique({ where: { key: campusKey }, select: { id: true } }))?.id ?? "none" } : {}),
      readAt: null,
    },
    data: { readAt: new Date() },
  });
  return { updated: result.count };
}

export async function markNotificationUnread(
  actor: Actor,
  notificationId: string,
  context: NotificationContext,
  campusKey?: CampusKey | null,
): Promise<{ updated: number }> {
  const result = await prisma.notification.updateMany({
    where: {
      id: notificationId,
      ...notificationRecipientWhere(actor, context),
      ...(campusKey ? { scopeCampusId: (await prisma.campus.findUnique({ where: { key: campusKey }, select: { id: true } }))?.id ?? "none" } : {}),
    },
    data: { readAt: null },
  });
  return { updated: result.count };
}

export async function markAllNotificationsRead(
  actor: Actor,
  context: NotificationContext,
  campusKey?: CampusKey | null,
): Promise<{ updated: number }> {
  const result = await prisma.notification.updateMany({
    where: {
      ...notificationRecipientWhere(actor, context),
      ...(campusKey ? { scopeCampusId: (await prisma.campus.findUnique({ where: { key: campusKey }, select: { id: true } }))?.id ?? "none" } : {}),
      readAt: null,
    },
    data: { readAt: new Date() },
  });
  return { updated: result.count };
}
