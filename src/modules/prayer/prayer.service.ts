import type { PrismaClient } from "@prisma/client";
import { allCampusPrismas, getCampusPrisma } from "@/lib/db/client";
import { normalizeCampusKey, type CampusKey } from "@/lib/db/campus-constants";
import { runWithCampus } from "@/lib/db/campus-context";
import { actorAuditFields } from "@/lib/rbac/actor";
import { can, canPurge, type Actor } from "@/lib/rbac/authorize";
import { recordAudit } from "@/modules/audit/audit.service";
import { notify } from "@/modules/notifications/services/notification.service";
import { PRAYER_CATEGORIES, PRAYER_STATUSES, type PrayerCategory, type PrayerStatus } from "@/content/prayer";
import { normalizePhoneNumber } from "@/lib/validation/phone";

export interface PublicPrayerRequestInput {
  campusKey: string;
  name?: string;
  email?: string;
  phone?: string;
  body: string;
  category?: string;
  contactConsent?: boolean;
  submissionId?: string;
}

export interface PrayerRequestFilters {
  q?: string;
  status?: string;
  category?: string;
  campusKey?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUBMISSION_PATTERN = /^[A-Za-z0-9_-]{8,80}$/;
const PRAYER_UNIT_FILTER = [{ key: "PRAYER" }, { name: { equals: "Prayer", mode: "insensitive" as const } }];

function category(value: string | undefined): PrayerCategory {
  return PRAYER_CATEGORIES.some((item) => item.value === value) ? (value as PrayerCategory) : "OTHER";
}

function status(value: string | undefined): PrayerStatus | null {
  return PRAYER_STATUSES.includes(value as PrayerStatus) ? (value as PrayerStatus) : null;
}

async function findPrayerUnit(db: PrismaClient, campusId: string) {
  return db.unit.findFirst({
    where: { campusId, OR: PRAYER_UNIT_FILTER },
    select: { id: true },
  });
}

async function campusIdFor(db: PrismaClient, key: CampusKey) {
  return db.campus.findUnique({ where: { key }, select: { id: true } });
}

/**
 * Public intake. The request is stored in the selected campus database, never
 * logged with its text, and routed to that campus's Prayer Unit Head.
 */
export async function submitPrayerRequest(input: PublicPrayerRequestInput) {
  const key = normalizeCampusKey(input.campusKey);
  if (!key) return { ok: false as const, reason: "INVALID_CAMPUS" };

  const body = input.body.trim();
  const name = input.name?.trim().slice(0, 120) || null;
  const email = input.email?.trim().toLowerCase().slice(0, 254) || null;
  const phone = normalizePhoneNumber(input.phone);
  const submissionId = input.submissionId?.trim() || null;

  if (body.length < 5 || body.length > 4000) return { ok: false as const, reason: "INVALID_REQUEST" };
  if (!phone) return { ok: false as const, reason: "INVALID_PHONE" };
  if (email && !EMAIL_PATTERN.test(email)) return { ok: false as const, reason: "INVALID_EMAIL" };
  if (submissionId && !SUBMISSION_PATTERN.test(submissionId)) return { ok: false as const, reason: "INVALID_SUBMISSION" };

  const db = getCampusPrisma(key);
  const campus = await db.campus.findUnique({ where: { key }, select: { id: true } });
  if (!campus) return { ok: false as const, reason: "CAMPUS_NOT_FOUND" };

  if (submissionId) {
    const existing = await db.prayerRequest.findUnique({ where: { submissionId }, select: { id: true } });
    if (existing) return { ok: true as const, requestId: existing.id };
  }

  const prayerUnit = await findPrayerUnit(db, campus.id);
  let created;
  try {
    created = await db.prayerRequest.create({
      data: {
        name,
        email,
        phone,
        body,
        category: category(input.category),
        contactConsent: input.contactConsent === true,
        campusId: campus.id,
        assignedUnitId: prayerUnit?.id ?? null,
        submissionId,
      },
      select: { id: true },
    });
  } catch (error) {
    if (submissionId && typeof error === "object" && error && "code" in error && error.code === "P2002") {
      const existing = await db.prayerRequest.findUnique({ where: { submissionId }, select: { id: true } });
      if (existing) return { ok: true as const, requestId: existing.id };
    }
    throw error;
  }

  if (prayerUnit) {
    const heads = await db.unitMembership.findMany({
      where: { unitId: prayerUnit.id, role: "HEAD", status: "ACTIVE", user: { status: "ACTIVE" } },
      select: { userId: true },
    });
    await runWithCampus(key, () =>
      Promise.all(
        heads.map((head) =>
          notify({
            userId: head.userId,
            title: "New prayer request received",
            body: "A new private prayer request is ready for the prayer team.",
            category: "SYSTEM",
            context: "ADMIN",
            scope: { type: "UNIT", id: prayerUnit.id, campusId: campus.id },
            link: `/admin/prayer-requests/${created.id}`,
          }),
        ),
      ),
    );
  }

  await runWithCampus(key, () =>
    recordAudit({
      actorType: "SYSTEM",
      action: "prayer.request.submit",
      entityType: "PrayerRequest",
      entityId: created.id,
      after: { status: "NEW", category: category(input.category) },
    }),
  );

  return { ok: true as const, requestId: created.id };
}

export interface PrayerAccess {
  all: boolean;
  campusKeys: CampusKey[];
}

/** Prayer Unit Heads and explicitly granted prayer roles only. */
export async function getPrayerAccess(actor: Actor): Promise<PrayerAccess> {
  if (!actor || actor.status !== "ACTIVE") return { all: false, campusKeys: [] };
  if (actor.isSuperAdmin || can(actor, "system:manage")) return { all: true, campusKeys: ["GK", "BOSSO"] };

  const campusKeys: CampusKey[] = [];
  for (const { key, db } of allCampusPrismas()) {
    const campus = await campusIdFor(db, key);
    if (!campus) continue;
    const explicitCampus = can(actor, "prayer:manage", { campusId: campus.id });
    const prayerUnit = await findPrayerUnit(db, campus.id);
    const explicitPrayerUnit = prayerUnit ? can(actor, "prayer:manage", { unitId: prayerUnit.id }) : false;
    // Existing Prayer Cord records may predate the role assignment. Keep the
    // membership check so their access survives while new assignments use the
    // unit-scoped prayer:manage permission.
    const unitHead = prayerUnit
      ? await db.unitMembership.findFirst({
          where: {
            userId: actor.id,
            role: "HEAD",
            status: "ACTIVE",
            unitId: prayerUnit.id,
            user: { status: "ACTIVE" },
          },
          select: { id: true },
        })
      : null;
    if (explicitCampus || explicitPrayerUnit || unitHead) campusKeys.push(key);
  }
  return { all: false, campusKeys };
}

export async function canAccessPrayerRequests(actor: Actor): Promise<boolean> {
  const access = await getPrayerAccess(actor);
  return access.all || access.campusKeys.length > 0;
}

async function findRequest(actor: Actor, requestId: string) {
  const access = await getPrayerAccess(actor);
  if (!access.all && access.campusKeys.length === 0) return null;
  const keys = access.all ? (["GK", "BOSSO"] as CampusKey[]) : access.campusKeys;
  for (const key of keys) {
    const db = getCampusPrisma(key);
    const campus = await campusIdFor(db, key);
    if (!campus) continue;
    const request = await db.prayerRequest.findFirst({
      where: { id: requestId, campusId: campus.id },
      include: {
        campus: { select: { key: true, name: true } },
        assignedTo: { select: { id: true, name: true } },
        notes: { include: { author: { select: { id: true, name: true } } }, orderBy: { createdAt: "asc" } },
      },
    });
    if (request) return { key, db, request };
  }
  return null;
}

export async function getPrayerRequestForActor(actor: Actor, requestId: string) {
  return findRequest(actor, requestId);
}

export async function listPrayerRequests(actor: Actor, filters: PrayerRequestFilters) {
  const access = await getPrayerAccess(actor);
  if (!access.all && access.campusKeys.length === 0) return { ok: false as const, reason: "FORBIDDEN" };

  const selectedCampus = filters.campusKey ? normalizeCampusKey(filters.campusKey) : null;
  const keys = access.all
    ? selectedCampus ? [selectedCampus] : (["GK", "BOSSO"] as CampusKey[])
    : access.campusKeys.filter((key) => !selectedCampus || key === selectedCampus);
  const requestedStatus = status(filters.status);
  const requestedCategory = filters.category && PRAYER_CATEGORIES.some((item) => item.value === filters.category) ? filters.category : null;
  const q = filters.q?.trim().slice(0, 120) || null;

  const rows = await Promise.all(
    keys.map(async (key) => {
      const db = getCampusPrisma(key);
      const campus = await campusIdFor(db, key);
      if (!campus) return [];
      const items = await db.prayerRequest.findMany({
        where: {
          campusId: campus.id,
          ...(requestedStatus ? { status: requestedStatus } : {}),
          ...(requestedCategory ? { category: requestedCategory as PrayerCategory } : {}),
          ...(q
            ? {
                OR: [
                  { name: { contains: q, mode: "insensitive" } },
                  { email: { contains: q, mode: "insensitive" } },
                  { body: { contains: q, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        include: {
          campus: { select: { key: true, name: true } },
          assignedTo: { select: { id: true, name: true } },
          _count: { select: { notes: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 250,
      });
      return items.map((request) => ({ campusKey: key, request }));
    }),
  );

  return {
    ok: true as const,
    items: rows.flat().sort((a, b) => b.request.createdAt.getTime() - a.request.createdAt.getTime()).slice(0, 250),
    access,
  };
}

export async function updatePrayerRequestStatus(params: {
  actor: Actor;
  requestId: string;
  status: string;
}) {
  const found = await findRequest(params.actor, params.requestId);
  if (!found) return { ok: false as const, reason: "FORBIDDEN" };
  const next = status(params.status);
  if (!next) return { ok: false as const, reason: "INVALID_STATUS" };

  const before = found.request.status;
  await found.db.prayerRequest.update({
    where: { id: params.requestId },
    data: { status: next, archivedAt: next === "ARCHIVED" ? new Date() : null },
  });
  await runWithCampus(found.key, () =>
    recordAudit({
      ...actorAuditFields(params.actor),
      action: "prayer.request.status",
      entityType: "PrayerRequest",
      entityId: params.requestId,
      before: { status: before },
      after: { status: next },
    }),
  );
  return { ok: true as const };
}

export async function addPrayerRequestNote(params: {
  actor: Actor;
  requestId: string;
  body: string;
}) {
  const found = await findRequest(params.actor, params.requestId);
  if (!found) return { ok: false as const, reason: "FORBIDDEN" };
  const body = params.body.trim();
  if (body.length < 1 || body.length > 2000) return { ok: false as const, reason: "INVALID_NOTE" };

  await found.db.prayerRequestNote.create({
    data: {
      requestId: params.requestId,
      authorId: params.actor.isSuperAdmin ? null : params.actor.id,
      body,
    },
  });
  await runWithCampus(found.key, () =>
    recordAudit({
      ...actorAuditFields(params.actor),
      action: "prayer.request.note",
      entityType: "PrayerRequest",
      entityId: params.requestId,
      after: { noteLength: body.length },
    }),
  );
  return { ok: true as const };
}

export async function getPrayerTeamMembers(actor: Actor, requestId: string) {
  const found = await findRequest(actor, requestId);
  if (!found) return [];
  const unitId = found.request.assignedUnitId ?? (await findPrayerUnit(found.db, found.request.campusId!))?.id;
  if (!unitId) return [];
  return found.db.unitMembership.findMany({
    where: { unitId, status: "ACTIVE", user: { status: "ACTIVE" } },
    select: { user: { select: { id: true, name: true } } },
    orderBy: { user: { name: "asc" } },
  });
}

export async function assignPrayerRequest(params: {
  actor: Actor;
  requestId: string;
  assignedToId?: string | null;
}) {
  const found = await findRequest(params.actor, params.requestId);
  if (!found) return { ok: false as const, reason: "FORBIDDEN" };
  const assignedToId = params.assignedToId?.trim() || null;

  if (assignedToId) {
    const unitId = found.request.assignedUnitId ?? (await findPrayerUnit(found.db, found.request.campusId!))?.id;
    if (!unitId) return { ok: false as const, reason: "INVALID_ASSIGNEE" };
    const member = await found.db.unitMembership.findFirst({
      where: { unitId, userId: assignedToId, status: "ACTIVE", user: { status: "ACTIVE" } },
      select: { id: true },
    });
    if (!member) return { ok: false as const, reason: "INVALID_ASSIGNEE" };
  }

  await found.db.prayerRequest.update({
    where: { id: params.requestId },
    data: { assignedToId },
  });
  await runWithCampus(found.key, () =>
    recordAudit({
      ...actorAuditFields(params.actor),
      action: "prayer.request.assign",
      entityType: "PrayerRequest",
      entityId: params.requestId,
      after: { assignedToId },
    }),
  );
  return { ok: true as const };
}

export async function deletePrayerRequest(actor: Actor, requestId: string) {
  if (!canPurge(actor)) return { ok: false as const, reason: "FORBIDDEN" };
  const found = await findRequest(actor, requestId);
  if (!found) return { ok: false as const, reason: "NOT_FOUND" };

  await found.db.prayerRequest.delete({ where: { id: requestId } });
  await runWithCampus(found.key, () =>
    recordAudit({
      ...actorAuditFields(actor),
      action: "prayer.request.delete",
      entityType: "PrayerRequest",
      entityId: requestId,
      before: { status: found.request.status },
    }),
  );
  return { ok: true as const };
}
