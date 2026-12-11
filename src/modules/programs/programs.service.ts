import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { can, programScope, type Actor, type ResourceScope } from "@/lib/rbac/authorize";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import { hasMeaningfulContent, sanitizeRichText } from "@/lib/content/rich-text";
import { notifyAudience } from "@/modules/announcements/announcement.service";
import {
  canPublishAnnouncement,
  validateAnnouncementScope,
  type AnnouncementAudience,
} from "@/modules/announcements/announcement.rules";

export type ProgramScope = "BOTH_CAMPUSES" | "CAMPUS" | "UNIT" | "FAMILY" | "DCG";

export interface ProgramSessionInput {
  campusKey?: "GK" | "BOSSO" | null;
  campusId?: string | null;
  title?: string;
  startsAt: Date;
  endsAt?: Date;
  venue?: string;
  instructions?: string;
  attendanceEnabled?: boolean;
}

export interface CreateProgramInput {
  title: string;
  description?: string;
  scope: ProgramScope;
  audience?: AnnouncementAudience;
  campusId?: string;
  unitId?: string;
  familyId?: string;
  dcgGroupId?: string;
  startsAt?: Date;
  endsAt?: Date;
  venue?: string;
  sessions?: ProgramSessionInput[];
  attendanceEnabled?: boolean;
  isRecurring?: boolean;
  recurrenceRule?: string;
  capacity?: number;
  requiresRegistration?: boolean;
  visibility?: "PUBLIC" | "MEMBERS";
  createLinkedAnnouncement?: boolean;
  publishLinkedAnnouncement?: boolean;
  announcementAudience?: AnnouncementAudience;
  announcementTitle?: string;
  announcementBody?: string;
}

async function resolveScope(data: CreateProgramInput): Promise<
  | { ok: true; scope: ResourceScope; campusId: string | null; shared: boolean }
  | { ok: false; reason: string }
> {
  switch (data.scope) {
    case "BOTH_CAMPUSES":
      return { ok: true, scope: {}, campusId: null, shared: true };
    case "CAMPUS": {
      if (!data.campusId) return { ok: false, reason: "CAMPUS_REQUIRED" };
      return { ok: true, scope: { campusId: data.campusId }, campusId: data.campusId, shared: false };
    }
    case "UNIT": {
      if (!data.unitId) return { ok: false, reason: "UNIT_REQUIRED" };
      const unit = await prisma.unit.findUnique({ where: { id: data.unitId } });
      if (!unit) return { ok: false, reason: "UNIT_NOT_FOUND" };
      return { ok: true, scope: { campusId: unit.campusId, unitId: unit.id }, campusId: unit.campusId, shared: false };
    }
    case "FAMILY": {
      if (!data.familyId) return { ok: false, reason: "FAMILY_REQUIRED" };
      const family = await prisma.campusFamily.findUnique({ where: { id: data.familyId } });
      if (!family) return { ok: false, reason: "FAMILY_NOT_FOUND" };
      return { ok: true, scope: { campusId: family.campusId, familyId: family.id }, campusId: family.campusId, shared: false };
    }
    case "DCG": {
      if (!data.dcgGroupId) return { ok: false, reason: "DCG_REQUIRED" };
      const group = await prisma.dcgGroup.findUnique({
        where: { id: data.dcgGroupId },
        include: { campus: true },
      });
      if (!group) return { ok: false, reason: "DCG_NOT_FOUND" };
      if (group.campus.key !== "GK") return { ok: false, reason: "DCG_GK_ONLY" };
      return { ok: true, scope: { campusId: group.campusId, dcgGroupId: group.id }, campusId: group.campusId, shared: false };
    }
    default:
      return { ok: false, reason: "INVALID_SCOPE" };
  }
}

function canManageScope(actor: Actor, scope: ResourceScope, scopeType: ProgramScope): boolean {
  if (scopeType === "BOTH_CAMPUSES") {
    return can(actor, "programs:manage", {}) || can(actor, "system:manage", {});
  }
  if (can(actor, "programs:manage", scope)) return true;
  // Campus administrators also oversee DCG programs on their campus.
  if (scopeType === "DCG" && can(actor, "dcg:manage", { campusId: scope.campusId })) return true;
  return false;
}

async function resolveSessions(
  data: CreateProgramInput,
  resolved: { campusId: string | null; shared: boolean },
): Promise<
  | { ok: true; sessions: Array<{ campusId: string | null; title?: string; startsAt: Date; endsAt?: Date; venue?: string; instructions?: string; attendanceEnabled: boolean }>; startsAt: Date; endsAt: Date | null; venue: string | null }
  | { ok: false; reason: string }
> {
  const requested = (data.sessions?.length
    ? data.sessions
    : [{
        campusId: resolved.campusId,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        venue: data.venue,
        attendanceEnabled: data.attendanceEnabled,
      }]) as ProgramSessionInput[];

  const sessions: Array<{ campusId: string | null; title?: string; startsAt: Date; endsAt?: Date; venue?: string; instructions?: string; attendanceEnabled: boolean }> = [];
  for (const item of requested) {
    if (!item.startsAt || Number.isNaN(item.startsAt.getTime())) return { ok: false, reason: "INVALID_START" };
    if (item.endsAt && (Number.isNaN(item.endsAt.getTime()) || item.endsAt <= item.startsAt)) {
      return { ok: false, reason: "INVALID_WINDOW" };
    }
    let campusId = item.campusId ?? null;
    if (item.campusKey) {
      const campus = await prisma.campus.findUnique({ where: { key: item.campusKey }, select: { id: true } });
      if (!campus) return { ok: false, reason: "CAMPUS_REQUIRED" };
      if (campusId && campusId !== campus.id) return { ok: false, reason: "SESSION_CAMPUS_MISMATCH" };
      campusId = campus.id;
    }
    if (campusId) {
      const campus = await prisma.campus.findUnique({ where: { id: campusId }, select: { id: true } });
      if (!campus) return { ok: false, reason: "CAMPUS_REQUIRED" };
    }
    if (!resolved.shared && campusId !== resolved.campusId) return { ok: false, reason: "SESSION_CAMPUS_MISMATCH" };
    sessions.push({
      campusId,
      title: item.title?.trim() || undefined,
      startsAt: item.startsAt,
      endsAt: item.endsAt,
      venue: item.venue?.trim() || undefined,
      instructions: item.instructions?.trim() || undefined,
      attendanceEnabled: item.attendanceEnabled ?? data.attendanceEnabled ?? true,
    });
  }
  if (sessions.length === 0) return { ok: false, reason: "SESSION_REQUIRED" };
  const startsAt = new Date(Math.min(...sessions.map((session) => session.startsAt.getTime())));
  const endTimes = sessions.map((session) => session.endsAt?.getTime()).filter((value): value is number => value !== undefined);
  const endsAt = data.endsAt ?? (endTimes.length ? new Date(Math.max(...endTimes)) : null);
  const venue = data.venue ?? sessions.find((session) => session.venue)?.venue ?? null;
  return { ok: true, sessions, startsAt, endsAt, venue };
}

export async function createProgram(actor: Actor, data: CreateProgramInput) {
  if (!data.title.trim()) return { ok: false as const, reason: "TITLE_REQUIRED" };
  const resolved = await resolveScope(data);
  if (!resolved.ok) return { ok: false as const, reason: resolved.reason };
  if (!canManageScope(actor, resolved.scope, data.scope)) return { ok: false as const, reason: "FORBIDDEN" };

  const sessionResult = await resolveSessions(data, resolved);
  if (!sessionResult.ok) return { ok: false as const, reason: sessionResult.reason };

  const audience = data.audience ?? defaultProgramAudience(data.scope);
  const linkedAudience = data.announcementAudience ?? defaultAnnouncementAudience(data.scope);
  const announcementBody = sanitizeRichText(
    data.announcementBody?.trim() || data.description?.trim() || data.title.trim(),
  );
  if (data.createLinkedAnnouncement) {
    if (!hasMeaningfulContent(announcementBody)) return { ok: false as const, reason: "ANNOUNCEMENT_BODY_REQUIRED" };
    const announcementScope = {
      audience: linkedAudience,
      campusId: resolved.campusId,
      unitId: data.scope === "UNIT" ? (data.unitId ?? null) : null,
      familyId: data.scope === "FAMILY" ? (data.familyId ?? null) : null,
      dcgGroupId: data.scope === "DCG" ? (data.dcgGroupId ?? null) : null,
      status: data.publishLinkedAnnouncement ? ("PUBLISHED" as const) : ("DRAFT" as const),
      expiresAt: sessionResult.endsAt,
    };
    const scopeError = validateAnnouncementScope(announcementScope);
    if (scopeError) return { ok: false as const, reason: scopeError };
    if (!canPublishAnnouncement(actor, announcementScope)) return { ok: false as const, reason: "ANNOUNCEMENT_FORBIDDEN" };
  }

  const { program, announcementId } = await prisma.$transaction(async (tx) => {
    const created = await tx.program.create({
      data: {
        title: data.title.trim(),
        description: data.description ? sanitizeRichText(data.description) : null,
        scope: data.scope,
        audience,
        campusId: resolved.campusId,
        unitId: data.scope === "UNIT" ? data.unitId : null,
        familyId: data.scope === "FAMILY" ? data.familyId : null,
        dcgGroupId: data.scope === "DCG" ? data.dcgGroupId : null,
        startsAt: sessionResult.startsAt,
        endsAt: sessionResult.endsAt,
        venue: sessionResult.venue,
        attendanceEnabled: data.attendanceEnabled ?? true,
        isRecurring: data.isRecurring ?? false,
        recurrenceRule: data.recurrenceRule,
        capacity: data.capacity,
        requiresRegistration: data.requiresRegistration ?? false,
        visibility: data.visibility ?? "MEMBERS",
        status: "SCHEDULED",
        createdById: actorUserId(actor),
        sessions: {
          create: sessionResult.sessions.map((session) => ({
            campusId: session.campusId,
            title: session.title,
            startsAt: session.startsAt,
            endsAt: session.endsAt,
            venue: session.venue,
            instructions: session.instructions,
            attendanceEnabled: session.attendanceEnabled,
          })),
        },
      },
    });
    let linkedAnnouncementId: string | null = null;
    if (data.createLinkedAnnouncement) {
      const announcement = await tx.announcement.create({
        data: {
          title: data.announcementTitle?.trim() || created.title,
          body: announcementBody,
          audience: linkedAudience,
          campusId: resolved.campusId,
          unitId: data.scope === "UNIT" ? (data.unitId ?? null) : null,
          familyId: data.scope === "FAMILY" ? (data.familyId ?? null) : null,
          dcgGroupId: data.scope === "DCG" ? (data.dcgGroupId ?? null) : null,
          programId: created.id,
          expiresAt: sessionResult.endsAt,
          status: data.publishLinkedAnnouncement ? "PUBLISHED" : "DRAFT",
          createdById: actorUserId(actor),
        },
      });
      linkedAnnouncementId = announcement.id;
    }
    return { program: created, announcementId: linkedAnnouncementId };
  });

  await recordAudit({
    ...actorAuditFields(actor),
    action: "program.create",
    entityType: "Program",
    entityId: program.id,
    after: { title: program.title, scope: program.scope, audience: program.audience, sessions: sessionResult.sessions.length, announcementId },
  });
  if (announcementId && data.publishLinkedAnnouncement) {
    await notifyAudience(announcementId).catch(() => undefined);
  }
  return { ok: true as const, programId: program.id, announcementId };
}

function defaultProgramAudience(scope: ProgramScope): AnnouncementAudience {
  switch (scope) {
    case "BOTH_CAMPUSES":
      return "BOTH_CAMPUSES";
    case "UNIT":
      return "UNIT";
    case "FAMILY":
      return "FAMILY";
    case "DCG":
      return "DCG";
    default:
      return "CAMPUS";
  }
}

function defaultAnnouncementAudience(scope: ProgramScope): AnnouncementAudience {
  return defaultProgramAudience(scope);
}


export interface UpdateProgramInput {
  title: string;
  description?: string;
  startsAt: Date;
  endsAt?: Date;
  venue?: string;
  capacity?: number;
  requiresRegistration?: boolean;
  visibility?: "PUBLIC" | "MEMBERS";
}

export async function updateProgram(actor: Actor, programId: string, data: UpdateProgramInput) {
  if (!data.title.trim()) return { ok: false as const, reason: "TITLE_REQUIRED" };
  if (Number.isNaN(data.startsAt.getTime())) return { ok: false as const, reason: "INVALID_START" };
  if (data.endsAt && (Number.isNaN(data.endsAt.getTime()) || data.endsAt <= data.startsAt)) {
    return { ok: false as const, reason: "INVALID_WINDOW" };
  }
  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: { unit: true, family: true, dcgGroup: true, announcement: true },
  });
  if (!program) return { ok: false as const, reason: "NOT_FOUND" };
  const scope = programScope(program);
  if (!canManageScope(actor, scope, program.scope as ProgramScope)) return { ok: false as const, reason: "FORBIDDEN" };

  const description = data.description ? sanitizeRichText(data.description) : null;
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.program.update({
      where: { id: programId },
      data: {
        title: data.title.trim(),
        description,
        startsAt: data.startsAt,
        endsAt: data.endsAt ?? null,
        venue: data.venue ?? null,
        capacity: data.capacity ?? null,
        requiresRegistration: data.requiresRegistration ?? false,
        visibility: data.visibility ?? "MEMBERS",
      },
    });
    if (program.announcement) {
      await tx.announcement.update({
        where: { id: program.announcement.id },
        data: {
          title: row.title,
          ...(description ? { body: description } : {}),
        },
      });
    }
    return row;
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "program.update",
    entityType: "Program",
    entityId: programId,
    before: { title: program.title, startsAt: program.startsAt.toISOString() },
    after: { title: updated.title, startsAt: updated.startsAt.toISOString() },
  });
  return { ok: true as const };
}

export async function approveProgram(actor: Actor, programId: string, approve: boolean) {
  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: { unit: true, family: true, dcgGroup: true },
  });
  if (!program) return { ok: false as const, reason: "NOT_FOUND" };
  const scope = programScope(program);
  if (!can(actor, "programs:approve", scope)) return { ok: false as const, reason: "FORBIDDEN" };

  await prisma.program.update({
    where: { id: programId },
    data: {
      approvedById: actorUserId(actor),
      approvedAt: new Date(),
      status: approve ? "SCHEDULED" : "CANCELLED",
    },
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "program.approve",
    entityType: "Program",
    entityId: programId,
    after: { approved: approve },
  });
  return { ok: true as const };
}

export async function cancelOrPostpone(actor: Actor, programId: string, status: "CANCELLED" | "POSTPONED") {
  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: { unit: true, family: true, dcgGroup: true },
  });
  if (!program) return { ok: false as const, reason: "NOT_FOUND" };
  const scope = programScope(program);
  if (!can(actor, "programs:manage", scope)) return { ok: false as const, reason: "FORBIDDEN" };
  await prisma.program.update({ where: { id: programId }, data: { status } });
  await recordAudit({
    ...actorAuditFields(actor),
    action: `program.${status.toLowerCase()}`,
    entityType: "Program",
    entityId: programId,
  });
  return { ok: true as const };
}

/** Programme audience eligibility is checked server-side. */
export async function isEligibleForProgram(
  userId: string,
  program: {
    scope: string;
    audience?: string | null;
    campusId: string | null;
    unitId: string | null;
    familyId: string | null;
    dcgGroupId: string | null;
  },
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      unitMemberships: { where: { status: "ACTIVE" } },
      familyMemberships: { where: { status: "ACTIVE" } },
      dcgMemberships: { where: { status: "ACTIVE" } },
    },
  });
  if (!user || user.status !== "ACTIVE") return false;
  const audience = program.audience ?? defaultProgramAudience(program.scope as ProgramScope);
  switch (audience) {
    case "PUBLIC":
    case "ALL_MEMBERS":
    case "BOTH_CAMPUSES":
      return true;
    case "CAMPUS":
      return user.campusId === program.campusId;
    case "UNIT":
      return user.unitMemberships.some((membership) => membership.unitId === program.unitId);
    case "FAMILY":
      return user.familyMemberships.some((membership) => membership.familyId === program.familyId);
    case "DCG":
    case "DCG_ALL":
      return user.dcgMemberships.some(
        (membership) => membership.dcgGroupId === program.dcgGroupId && membership.status === "ACTIVE",
      );
    default:
      return false;
  }
}

/**
 * Attendance is bound to a session, not to the member's home campus. A member
 * may attend another campus session with the same account. Unit, forum and DCG
 * audience restrictions still apply.
 */
export async function isEligibleForAttendance(
  userId: string,
  program: {
    scope: string;
    audience?: string | null;
    campusId: string | null;
    unitId: string | null;
    familyId: string | null;
    dcgGroupId: string | null;
  },
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      unitMemberships: { where: { status: "ACTIVE" } },
      familyMemberships: { where: { status: "ACTIVE" } },
      dcgMemberships: { where: { status: "ACTIVE" } },
    },
  });
  if (!user || user.status !== "ACTIVE") return false;
  const audience = program.audience ?? defaultProgramAudience(program.scope as ProgramScope);
  if (audience === "UNIT") {
    return user.unitMemberships.some((membership) => membership.unitId === program.unitId);
  }
  if (audience === "FAMILY") {
    return user.familyMemberships.some((membership) => membership.familyId === program.familyId);
  }
  if (audience === "DCG" || audience === "DCG_ALL") {
    return user.dcgMemberships.some(
      (membership) => membership.dcgGroupId === program.dcgGroupId && membership.status === "ACTIVE",
    );
  }
  return true;
}

export async function registerForProgram(actor: Actor, programId: string) {
  const program = await prisma.program.findUnique({ where: { id: programId } });
  if (!program || !program.requiresRegistration) return { ok: false as const, reason: "REGISTRATION_NOT_OPEN" };
  if (program.status !== "SCHEDULED" && program.status !== "ONGOING") {
    return { ok: false as const, reason: "PROGRAM_NOT_OPEN" };
  }
  if (!(await isEligibleForProgram(actor.id, program))) return { ok: false as const, reason: "NOT_ELIGIBLE" };
  if (program.capacity != null) {
    const count = await prisma.programRegistration.count({ where: { programId } });
    if (count >= program.capacity) return { ok: false as const, reason: "CAPACITY_REACHED" };
  }
  await prisma.programRegistration.upsert({
    where: { programId_userId: { programId, userId: actor.id } },
    update: {},
    create: { programId, userId: actor.id },
  });
  return { ok: true as const };
}
