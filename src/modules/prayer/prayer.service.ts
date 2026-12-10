import type { PrismaClient } from "@prisma/client";
import { allCampusPrismas, getCampusPrisma } from "@/lib/db/client";
import type { CampusKey } from "@/lib/db/campus-constants";
import { runWithCampus } from "@/lib/db/campus-context";
import { actorAuditFields } from "@/lib/rbac/actor";
import { can, canPurge, type Actor } from "@/lib/rbac/authorize";
import { recordAudit } from "@/modules/audit/audit.service";
import { notify } from "@/modules/notifications/services/notification.service";
import { PRAYER_CATEGORIES, PRAYER_STATUSES, type PrayerCategory, type PrayerStatus } from "@/content/prayer";
import { normalizePhoneNumber } from "@/lib/validation/phone";

export interface PublicPrayerRequestInput {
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
 * Public intake. Prayer requests are a shared exception to campus database
 * separation: the canonical shared copy lives in the GK database with no campus
 * label, and both campus prayer teams read it through the shared request layer.
 */
export async function submitPrayerRequest(input: PublicPrayerRequestInput) {
  const body = input.body.trim();
  const name = input.name?.trim().slice(0, 120) || null;
  const email = input.email?.trim().toLowerCase().slice(0, 254) || null;
  const phone = normalizePhoneNumber(input.phone);
  const submissionId = input.submissionId?.trim() || null;

  if (body.length < 5 || body.length > 4000) return { ok: false as const, reason: "INVALID_REQUEST" };
  if (!phone) return { ok: false as const, reason: "INVALID_PHONE" };
  if (email && !EMAIL_PATTERN.test(email)) return { ok: false as const, reason: "INVALID_EMAIL" };
  if (submissionId && !SUBMISSION_PATTERN.test(submissionId)) return { ok: false as const, reason: "INVALID_SUBMISSION" };

  const key: CampusKey = "GK";
  const db = getCampusPrisma(key);

  if (submissionId) {
    const existing = await db.prayerRequest.findUnique({ where: { submissionId }, select: { id: true } });
    if (existing) return { ok: true as const, requestId: existing.id };
  }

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
        campusId: null,
        assignedUnitId: null,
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

  const prayerUnits = await Promise.all(allCampusPrismas().map(async ({ key: campusKey, db: campusDb }) => {
    const campus = await campusDb.campus.findUnique({ where: { key: campusKey }, select: { id: true } });
    if (!campus) return null;
    const unit = await findPrayerUnit(campusDb, campus.id);
    return unit ? { campusKey, campusId: campus.id, unitId: unit.id, db: campusDb } : null;
  }));
  await Promise.all(prayerUnits.filter((unit): unit is NonNullable<typeof unit> => unit !== null).map(async (unit) => {
    const heads = await unit.db.unitMembership.findMany({
      where: { unitId: unit.unitId, role: "HEAD", status: "ACTIVE", user: { status: "ACTIVE" } },
      select: { userId: true },
    });
    await runWithCampus(unit.campusKey, () =>
      Promise.all(
        heads.map((head) =>
          notify({
            userId: head.userId,
            title: "New prayer request received",
            body: "A new private prayer request is ready for the prayer team.",
            category: "SYSTEM",
            context: "ADMIN",
            scope: { type: "UNIT", id: unit.unitId, campusId: unit.campusId },
            link: `/admin/prayer-requests/${created.id}?campus=${unit.campusKey}`,
          }),
        ),
      ),
    );
  }));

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

async function findRequest(actor: Actor, requestId: string, campusKey?: CampusKey | null) {
  const access = await getPrayerAccess(actor);
  if (!access.all && access.campusKeys.length === 0) return null;
  const keys = campusKey ? [campusKey] : (["GK", "BOSSO"] as CampusKey[]);
  for (const key of keys) {
    const db = getCampusPrisma(key);
    const request = await db.prayerRequest.findFirst({
      where: { id: requestId },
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

export async function getPrayerRequestForActor(actor: Actor, requestId: string, campusKey?: CampusKey | null) {
  return findRequest(actor, requestId, campusKey);
}

export async function listPrayerRequests(actor: Actor, filters: PrayerRequestFilters) {
  const access = await getPrayerAccess(actor);
  if (!access.all && access.campusKeys.length === 0) return { ok: false as const, reason: "FORBIDDEN" };

  // Prayer requests are shared across both campus prayer teams. Campus filters
  // are intentionally ignored so neither campus can hide the other's requests.
  const keys = ["GK", "BOSSO"] as CampusKey[];
  const requestedStatus = status(filters.status);
  const requestedCategory = filters.category && PRAYER_CATEGORIES.some((item) => item.value === filters.category) ? filters.category : null;
  const q = filters.q?.trim().slice(0, 120) || null;

  const rows = await Promise.all(
    keys.map(async (key) => {
      const db = getCampusPrisma(key);
      const items = await db.prayerRequest.findMany({
        where: {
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
  campusKey?: CampusKey | null;
}) {
  const found = await findRequest(params.actor, params.requestId, params.campusKey);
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
  campusKey?: CampusKey | null;
}) {
  const found = await findRequest(params.actor, params.requestId, params.campusKey);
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

export async function getPrayerTeamMembers(actor: Actor, requestId: string, campusKey?: CampusKey | null) {
  const found = await findRequest(actor, requestId, campusKey);
  if (!found) return [];
  const unitIds = found.request.assignedUnitId
    ? [found.request.assignedUnitId]
    : (await Promise.all(allCampusPrismas().map(async ({ key, db }) => {
        const campus = await campusIdFor(db, key);
        return campus ? (await findPrayerUnit(db, campus.id))?.id ?? null : null;
      }))).filter((id): id is string => Boolean(id));
  const rows = await Promise.all(allCampusPrismas().map(({ db }) =>
    db.unitMembership.findMany({
      where: { unitId: { in: unitIds.length ? unitIds : ["none"] }, status: "ACTIVE", user: { status: "ACTIVE" } },
      select: { user: { select: { id: true, name: true } } },
      orderBy: { user: { name: "asc" } },
    }),
  ));
  const byId = new Map(rows.flat().map((row) => [row.user.id, row]));
  return [...byId.values()].sort((a, b) => a.user.name.localeCompare(b.user.name));
}

export async function assignPrayerRequest(params: {
  actor: Actor;
  requestId: string;
  assignedToId?: string | null;
  campusKey?: CampusKey | null;
}) {
  const found = await findRequest(params.actor, params.requestId, params.campusKey);
  if (!found) return { ok: false as const, reason: "FORBIDDEN" };
  const assignedToId = params.assignedToId?.trim() || null;

  if (assignedToId) {
    const unitIds = found.request.assignedUnitId
      ? [found.request.assignedUnitId]
      : (await Promise.all(allCampusPrismas().map(async ({ key, db }) => {
          const campus = await campusIdFor(db, key);
          return campus ? (await findPrayerUnit(db, campus.id))?.id ?? null : null;
        }))).filter((id): id is string => Boolean(id));
    const member = await Promise.all(allCampusPrismas().map(({ db }) =>
      db.unitMembership.findFirst({
        where: { unitId: { in: unitIds.length ? unitIds : ["none"] }, userId: assignedToId, status: "ACTIVE", user: { status: "ACTIVE" } },
        select: { id: true },
      }),
    ));
    if (!member.some(Boolean)) return { ok: false as const, reason: "INVALID_ASSIGNEE" };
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

export async function deletePrayerRequest(actor: Actor, requestId: string, campusKey?: CampusKey | null) {
  if (!canPurge(actor)) return { ok: false as const, reason: "FORBIDDEN" };
  const found = await findRequest(actor, requestId, campusKey);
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
