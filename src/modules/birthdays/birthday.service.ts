import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma, type CampusKey } from "@/lib/db/client";
import { campusOwners } from "@/lib/db/campus-owner";
import { canReadMember, type Actor } from "@/lib/rbac/authorize";
import {
  birthdayCandidatesForDate,
  birthdayMatchesDate,
  birthdayOccurrenceInWeek,
  birthdayWeekCandidates,
  birthdayWeekDates,
  compareDates,
  formatBirthdayShort,
  isValidBirthday,
  occurrenceLabel,
  todayInLagos,
  type Birthday,
  type CalendarDate,
} from "./birthday.rules";

const BIRTHDAY_MEMBER_SELECT = {
  id: true,
  name: true,
  photoFileId: true,
  gender: true,
  campusId: true,
  academicLevel: true,
  birthdayDay: true,
  birthdayMonth: true,
  campus: { select: { key: true, name: true } },
  unitMemberships: {
    where: { status: "ACTIVE" as const },
    select: { unitId: true, unit: { select: { name: true } } },
  },
  familyMemberships: {
    where: { status: "ACTIVE" as const },
    select: {
      familyId: true,
      family: {
        select: {
          academicLevel: true,
          identity: { select: { name: true } },
        },
      },
    },
    orderBy: { joinedAt: "asc" as const },
    take: 1,
  },
} satisfies Prisma.UserSelect;

type BirthdayRow = Prisma.UserGetPayload<{ select: typeof BIRTHDAY_MEMBER_SELECT }>;

export interface BirthdayMember {
  id: string;
  name: string;
  photoFileId: string | null;
  campusId: string;
  campusKey: CampusKey;
  campusName: string;
  academicLevel: string | null;
  birthday: Birthday;
  birthdayLabel: string;
  familyName: string | null;
  familyLevel: string | null;
  unitNames: string[];
}

export interface BirthdayWeekMember extends BirthdayMember {
  occurrence: CalendarDate;
  occurrenceLabel: string;
}

export interface BirthdayView {
  ownName: string | null;
  ownBirthday: Birthday | null;
  ownBirthdayLabel: string | null;
  ownIsToday: boolean;
  today: BirthdayMember[];
  week: BirthdayWeekMember[];
  sharing: BirthdayMember[];
  month: BirthdayMember[];
  campusKeys: CampusKey[];
  scopeLabel: string;
}

function birthdayOf(row: { birthdayDay: number | null; birthdayMonth: number | null }): Birthday | null {
  if (row.birthdayDay === null || row.birthdayMonth === null) return null;
  return isValidBirthday(row.birthdayDay, row.birthdayMonth)
    ? { day: row.birthdayDay, month: row.birthdayMonth }
    : null;
}

function toMember(row: BirthdayRow, campusKey: CampusKey): BirthdayMember | null {
  const birthday = birthdayOf(row);
  if (!birthday) return null;
  const family = row.familyMemberships[0]?.family;
  return {
    id: row.id,
    name: row.name,
    photoFileId: row.photoFileId,
    campusId: row.campusId ?? "",
    campusKey,
    campusName: row.campus?.name ?? campusKey,
    academicLevel: row.academicLevel,
    birthday,
    birthdayLabel: formatBirthdayShort(birthday),
    familyName: family?.identity.name ?? null,
    familyLevel: family?.academicLevel ?? null,
    unitNames: row.unitMemberships.map((membership) => membership.unit.name),
  };
}

function candidateWhere(candidates: Birthday[]): Prisma.UserWhereInput {
  return {
    OR: candidates.map((candidate) => ({ birthdayMonth: candidate.month, birthdayDay: candidate.day })),
  };
}

async function queryBirthdayRows(
  db: PrismaClient,
  campusId: string,
  candidates: Birthday[],
  options: { visibleOnly?: boolean } = {},
): Promise<BirthdayRow[]> {
  if (candidates.length === 0) return [];
  return db.user.findMany({
    where: {
      campusId,
      status: "ACTIVE",
      anonymizedAt: null,
      birthdayMonth: { not: null },
      birthdayDay: { not: null },
      ...(options.visibleOnly === false ? {} : { birthdayVisible: true }),
      ...candidateWhere(candidates),
    },
    select: BIRTHDAY_MEMBER_SELECT,
    orderBy: [{ name: "asc" }],
  });
}

async function queryMonthRows(db: PrismaClient, campusId: string, month: number): Promise<BirthdayRow[]> {
  return db.user.findMany({
    where: {
      campusId,
      status: "ACTIVE",
      anonymizedAt: null,
      birthdayVisible: true,
      birthdayMonth: month,
      birthdayDay: { not: null },
    },
    select: BIRTHDAY_MEMBER_SELECT,
    orderBy: [{ birthdayDay: "asc" }, { name: "asc" }],
  });
}

async function ownRow(actor: Actor, db: PrismaClient): Promise<BirthdayRow | null> {
  if (!actor.id || actor.isSuperAdmin) return null;
  return db.user.findUnique({ where: { id: actor.id }, select: BIRTHDAY_MEMBER_SELECT });
}

function buildWeek(rows: BirthdayRow[], campusKey: CampusKey, today: CalendarDate): BirthdayWeekMember[] {
  const byId = new Map<string, BirthdayWeekMember>();
  for (const row of rows) {
    const member = toMember(row, campusKey);
    if (!member) continue;
    const occurrence = birthdayOccurrenceInWeek(member.birthday, today);
    if (!occurrence) continue;
    byId.set(member.id, {
      ...member,
      occurrence,
      occurrenceLabel: occurrenceLabel(occurrence, today),
    });
  }
  return [...byId.values()].sort((a, b) => compareDates(a.occurrence, b.occurrence) || a.name.localeCompare(b.name));
}

function buildToday(rows: BirthdayRow[], campusKey: CampusKey, today: CalendarDate): BirthdayMember[] {
  return rows
    .map((row) => toMember(row, campusKey))
    .filter((member): member is BirthdayMember => Boolean(member && birthdayMatchesDate(member.birthday, today)))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function buildSharing(rows: BirthdayRow[], campusKey: CampusKey, birthday: Birthday | null, excludeId?: string): BirthdayMember[] {
  if (!birthday) return [];
  return rows
    .map((row) => toMember(row, campusKey))
    .filter((member): member is BirthdayMember => Boolean(member && member.id !== excludeId && member.birthday.month === birthday.month && member.birthday.day === birthday.day))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function buildMonth(rows: BirthdayRow[], campusKey: CampusKey, month: number): BirthdayMember[] {
  return rows
    .map((row) => toMember(row, campusKey))
    .filter((member): member is BirthdayMember => Boolean(member && member.birthday.month === month))
    .sort((a, b) => a.birthday.day - b.birthday.day || a.name.localeCompare(b.name));
}

function dedupe<T extends { id: string; campusKey: CampusKey }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = `${item.campusKey}:${item.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function ownerFor(actor: Actor): Promise<Array<{ key: CampusKey; db: PrismaClient; campusId: string; campusName: string }>> {
  if (actor.isSuperAdmin) return campusOwners();

  // An administrator's selected position decides the campus, not their home
  // campus: a Bosso member may hold a GK campus assignment.
  const assignmentCampusId = actor.assignments.find((assignment) => assignment.campusId)?.campusId ?? null;
  if (assignmentCampusId) {
    const campus = await prisma.campus.findUnique({ where: { id: assignmentCampusId }, select: { key: true, id: true, name: true } });
    return campus ? [{ key: campus.key as CampusKey, db: prisma, campusId: campus.id, campusName: campus.name }] : [];
  }

  if (actor.campusKey) {
    const campus = await prisma.campus.findUnique({ where: { key: actor.campusKey }, select: { id: true, name: true } });
    return campus ? [{ key: actor.campusKey, db: prisma, campusId: campus.id, campusName: campus.name }] : [];
  }
  return [];
}

/** Member birthday view is always limited to the member's own campus. */
export async function getMemberBirthdayView(actor: Actor, now = new Date()): Promise<BirthdayView> {
  const today = todayInLagos(now);
  const owners = await ownerFor(actor);
  const owner = owners[0];
  if (!owner) {
    return {
      ownName: null,
      ownBirthday: null,
      ownBirthdayLabel: null,
      ownIsToday: false,
      today: [],
      week: [],
      sharing: [],
      month: [],
      campusKeys: [],
      scopeLabel: "No campus",
    };
  }

  const db = owner.db;
  const own = await ownRow(actor, db);
  const ownBirthday = own ? birthdayOf(own) : null;
  const [todayRows, weekRows, sharingRows, monthRows] = await Promise.all([
    queryBirthdayRows(db, owner.campusId, birthdayCandidatesForDate(today)),
    queryBirthdayRows(db, owner.campusId, birthdayWeekCandidates(today)),
    ownBirthday ? queryBirthdayRows(db, owner.campusId, [{ month: ownBirthday.month, day: ownBirthday.day }]) : Promise.resolve([]),
    queryMonthRows(db, owner.campusId, today.month),
  ]);

  return {
    ownName: own?.name ?? null,
    ownBirthday,
    ownBirthdayLabel: ownBirthday ? formatBirthdayShort(ownBirthday) : null,
    ownIsToday: ownBirthday ? birthdayMatchesDate(ownBirthday, today) : false,
    today: buildToday(todayRows, owner.key, today),
    week: buildWeek(weekRows, owner.key, today),
    sharing: buildSharing(sharingRows, owner.key, ownBirthday, actor.id),
    month: buildMonth(monthRows, owner.key, today.month),
    campusKeys: [owner.key],
    scopeLabel: `${owner.campusName} campus`,
  };
}

function visibleToAdmin(actor: Actor, row: BirthdayRow): boolean {
  if (actor.isSuperAdmin) return true;
  return canReadMember(actor, {
    campusId: row.campusId,
    gender: row.gender,
    unitIds: row.unitMemberships.map((membership) => membership.unitId),
    familyIds: row.familyMemberships.map((membership) => membership.familyId),
  });
}

/**
 * Admin view is filtered by the ordinary administrator's existing member-read
 * scope, including unit/family scope and gender restrictions. Super Admin uses
 * the explicit campus context (All Campuses combines both independent DBs).
 */
export async function getAdminBirthdayView(actor: Actor, now = new Date()): Promise<BirthdayView> {
  const today = todayInLagos(now);
  const owners = await ownerFor(actor);
  const candidatesToday = birthdayCandidatesForDate(today);
  const candidatesWeek = birthdayWeekCandidates(today);

  const perCampus = await Promise.all(
    owners.map(async (owner) => {
      const db = owner.db;
      const [todayRows, weekRows, monthRows, own] = await Promise.all([
        queryBirthdayRows(db, owner.campusId, candidatesToday),
        queryBirthdayRows(db, owner.campusId, candidatesWeek),
        queryMonthRows(db, owner.campusId, today.month),
        ownRow(actor, db),
      ]);
      return { owner, todayRows, weekRows, monthRows, own };
    }),
  );

  const ownBirthday = perCampus.map((campus) => (campus.own ? birthdayOf(campus.own) : null)).find(Boolean) ?? null;
  const todayMembers: BirthdayMember[] = [];
  const weekMembers: BirthdayWeekMember[] = [];
  const monthMembers: BirthdayMember[] = [];

  for (const { owner, todayRows, weekRows, monthRows } of perCampus) {
    const filteredToday = todayRows.filter((row) => visibleToAdmin(actor, row));
    const filteredWeek = weekRows.filter((row) => visibleToAdmin(actor, row));
    const filteredMonth = monthRows.filter((row) => visibleToAdmin(actor, row));
    todayMembers.push(...buildToday(filteredToday, owner.key, today));
    weekMembers.push(...buildWeek(filteredWeek, owner.key, today));
    monthMembers.push(...buildMonth(filteredMonth, owner.key, today.month));
  }

  return {
    ownName: perCampus.map((campus) => campus.own?.name).find(Boolean) ?? null,
    ownBirthday,
    ownBirthdayLabel: ownBirthday ? formatBirthdayShort(ownBirthday) : null,
    ownIsToday: ownBirthday ? birthdayMatchesDate(ownBirthday, today) : false,
    today: dedupe(todayMembers).sort((a, b) => a.name.localeCompare(b.name)),
    week: dedupe(weekMembers).sort((a, b) => compareDates(a.occurrence, b.occurrence) || a.name.localeCompare(b.name)),
    // Personal birthday sharing belongs to the member portal only.
    sharing: [],
    month: dedupe(monthMembers).sort((a, b) => a.birthday.day - b.birthday.day || a.name.localeCompare(b.name)),
    campusKeys: owners.map((owner) => owner.key),
    scopeLabel: actor.isSuperAdmin
      ? owners.length === 1
        ? `${owners[0]!.campusName} campus`
        : "All campuses"
      : `${owners[0]?.campusName ?? "Campus"} scope`,
  };
}

/** Calendar dates for the current member/admin view, useful for empty-state copy. */
export function birthdayWeekRange(now = new Date()): CalendarDate[] {
  return birthdayWeekDates(todayInLagos(now));
}
