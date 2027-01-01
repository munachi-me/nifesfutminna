import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import type { Actor } from "@/lib/rbac/authorize";
import { isEffective } from "@/lib/rbac/authorize";
import { prisma } from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { getMobileActorAccess, type MobileActorAccess } from "@/lib/auth/mobile";
import { listActiveAdminPositionsForUser } from "@/modules/administration/admin-positions";
import type {
  MobileAnnouncement,
  MobileBirthdayMember,
  MobileBirthdayNote,
  MobileDirectoryMember,
  MobileNotification,
  MobileProgram,
  MobileUser,
} from "@nifes/contracts";

export function mobileJson<T>(data: T, init: ResponseInit = {}): NextResponse<T> {
  return NextResponse.json(data, {
    ...init,
    headers: { "Cache-Control": "no-store", ...(init.headers ?? {}) },
  });
}

export function mobileError(code: string, status = 400, message?: string): NextResponse {
  return mobileJson({ error: code, ...(message ? { message } : {}) }, { status });
}

export function isMobileResponse(value: unknown): value is NextResponse {
  return value instanceof Response;
}

export async function requireMobileActor(
  request: Request,
  options: { requireReady?: boolean } = {},
): Promise<MobileActorAccess | NextResponse> {
  const session = await getMobileActorAccess(request);
  if (!session) return mobileError("UNAUTHENTICATED", 401);
  if (options.requireReady !== false && !session.ready) {
    return mobileJson(
      {
        error: "ONBOARDING_REQUIRED",
        requiresVerification: !session.access.emailVerified,
        requiresOnboarding: !session.access.onboardingCompletedAt || !session.access.photoFileId,
      },
      { status: 403 },
    );
  }
  return session;
}

export function mobilePhotoUrl(userId: string, photoFileId: string | null): string | null {
  return photoFileId ? `/api/members/${userId}/photo` : null;
}

export function permissionsForActor(actor: Actor): string[] {
  return [
    ...new Set(
      actor.assignments
        .filter((assignment) => isEffective(assignment))
        .flatMap((assignment) => assignment.permissions),
    ),
  ];
}

const MOBILE_USER_INCLUDE = {
  campus: { select: { id: true, key: true, name: true } },
  unitMemberships: {
    include: { unit: { select: { id: true, name: true, alias: true, headDesignation: true } } },
    orderBy: { joinedAt: "asc" as const },
  },
  unitApplications: {
    where: { status: "PENDING" as const },
    include: { unit: { select: { id: true, name: true, alias: true, headDesignation: true } } },
  },
  familyMemberships: {
    include: { family: { include: { identity: { select: { name: true } } } } },
    orderBy: { joinedAt: "asc" as const },
  },
  familyApplications: {
    where: { status: "PENDING" as const },
    include: { family: { include: { identity: { select: { name: true } } } } },
  },
  dcgMemberships: {
    include: { dcgGroup: { select: { id: true, name: true, locationName: true } } },
  },
  tags: {
    include: { tag: { select: { key: true, name: true } } },
    where: { effectiveUntil: null },
  },
} satisfies Prisma.UserInclude;

type MobileUserRow = Prisma.UserGetPayload<{ include: typeof MOBILE_USER_INCLUDE }>;

function mapUserRow(user: MobileUserRow, actor: Actor, adminPositions: MobileUser["adminPositions"]): MobileUser {
  const activeUnits = user.unitMemberships
    .filter((membership) => membership.status === "ACTIVE")
    .map((membership) => ({
      id: membership.unit.id,
      name: membership.unit.name,
      alias: membership.unit.alias,
      headDesignation: membership.unit.headDesignation,
      role: membership.role,
      status: "ACTIVE" as const,
    }));
  const pendingUnits = user.unitApplications.map((application) => ({
    id: application.unit.id,
    name: application.unit.name,
    alias: application.unit.alias,
    headDesignation: application.unit.headDesignation,
    role: null,
    status: "PENDING" as const,
  }));
  const activeFamilies = user.familyMemberships
    .filter((membership) => membership.status === "ACTIVE")
    .map((membership) => ({
      id: membership.family.id,
      name: membership.family.identity.name,
      level: membership.family.academicLevel,
      role: membership.role,
      status: "ACTIVE" as const,
      headName: null,
    }));
  const pendingFamilies = user.familyApplications.map((application) => ({
    id: application.family.id,
    name: application.family.identity.name,
    level: application.family.academicLevel,
    role: null,
    status: "PENDING" as const,
    headName: null,
  }));
  const dcgGroups = user.dcgMemberships.map((membership) => ({
    id: membership.dcgGroup.id,
    name: membership.dcgGroup.name,
    locationName: membership.dcgGroup.locationName,
    role: null,
    status: membership.status === "ACTIVE" ? ("ACTIVE" as const) : membership.status === "PENDING" ? ("PENDING" as const) : null,
  }));

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    username: user.username,
    emailVerified: user.emailVerified,
    onboardingCompletedAt: user.onboardingCompletedAt?.toISOString() ?? null,
    hasPhoto: Boolean(user.photoFileId),
    photoUrl: mobilePhotoUrl(user.id, user.photoFileId),
    campusId: user.campusId,
    campusKey: normalizeCampusKey(user.campus?.key),
    campusName: user.campus?.name ?? null,
    department: user.department,
    academicLevel: user.academicLevel,
    location: user.location,
    phone: user.phone,
    gender: user.gender,
    birthdayDay: user.birthdayDay,
    birthdayMonth: user.birthdayMonth,
    birthdayVisible: user.birthdayVisible,
    birthdayPublic: user.birthdayPublic,
    tags: user.tags.map((tag) => ({ key: tag.tag.key, name: tag.tag.name })),
    units: [...activeUnits, ...pendingUnits],
    families: [...activeFamilies, ...pendingFamilies],
    dcgGroups,
    permissions: permissionsForActor(actor),
    adminPositions,
  };
}

export async function mobileUserForId(userId: string, actor: Actor): Promise<MobileUser | null> {
  const [user, positions] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, include: MOBILE_USER_INCLUDE }),
    listActiveAdminPositionsForUser(userId),
  ]);
  if (!user) return null;
  return mapUserRow(user, actor, positions.map((position) => ({
    assignmentId: position.assignmentId,
    label: position.label,
    scopeType: position.scopeType,
    campusKey: position.campusKey ?? null,
  })));
}

export function mapProgram(program: {
  id: string;
  title: string;
  description: string | null;
  startsAt: Date;
  endsAt: Date | null;
  location?: string | null;
  scope: string;
  campus: { name: string } | null;
  registrations?: { userId: string }[];
}, userId: string): MobileProgram {
  return {
    id: program.id,
    title: program.title,
    description: program.description,
    startsAt: program.startsAt.toISOString(),
    endsAt: program.endsAt?.toISOString() ?? null,
    location: program.location ?? null,
    scope: program.scope,
    campusName: program.campus?.name ?? null,
    registered: Boolean(program.registrations?.some((registration) => registration.userId === userId)),
  };
}

export function mapAnnouncement(announcement: {
  id: string;
  title: string;
  body: string;
  isPinned: boolean;
  createdAt: Date;
  expiresAt: Date | null;
  audience: string;
}): MobileAnnouncement {
  return {
    id: announcement.id,
    title: announcement.title,
    body: announcement.body,
    isPinned: announcement.isPinned,
    createdAt: announcement.createdAt.toISOString(),
    expiresAt: announcement.expiresAt?.toISOString() ?? null,
    audience: announcement.audience,
  };
}

export function mapBirthdayMember(member: {
  id: string;
  name: string;
  photoFileId: string | null;
  campusKey: string;
  campusName: string;
  academicLevel: string | null;
  birthdayLabel: string;
  familyName: string | null;
  unitNames: string[];
}, occurrenceLabel?: string): MobileBirthdayMember {
  return {
    id: member.id,
    name: member.name,
    photoUrl: mobilePhotoUrl(member.id, member.photoFileId),
    campusKey: member.campusKey,
    campusName: member.campusName,
    academicLevel: member.academicLevel,
    birthdayLabel: member.birthdayLabel,
    familyName: member.familyName,
    unitNames: member.unitNames,
    ...(occurrenceLabel ? { occurrenceLabel } : {}),
  };
}

export function mapDirectoryMember(member: {
  id: string;
  name: string;
  photoFileId: string | null;
  campus: { key: string; name: string } | null;
  department: string | null;
  academicLevel: string | null;
  familyMemberships: Array<{ family: { identity: { name: string } } }>;
  unitMemberships: Array<{ unit: { name: string } }>;
  tags: Array<{ tag: { key: string; name: string } }>;
  phone?: string | null;
}): MobileDirectoryMember {
  return {
    id: member.id,
    name: member.name,
    photoUrl: mobilePhotoUrl(member.id, member.photoFileId),
    campusKey: normalizeCampusKey(member.campus?.key),
    campusName: member.campus?.name ?? null,
    department: member.department,
    academicLevel: member.academicLevel,
    familyName: member.familyMemberships[0]?.family.identity.name ?? null,
    unitNames: member.unitMemberships.map((membership) => membership.unit.name),
    tags: member.tags.map((tag) => ({ key: tag.tag.key, name: tag.tag.name })),
    isMainHouseExecutive: member.tags.some((tag) =>
      ["PRESIDENT", "VICE_PRESIDENT", "GENERAL_SECRETARY", "ASSISTANT_GENERAL_SECRETARY", "FINANCIAL_SECRETARY", "TREASURER", "SISTERS_WELFARE_CORD", "BROTHERS_CORD", "FYB_CORD"].includes(tag.tag.key),
    ),
    phone: member.phone ?? null,
  };
}

export function mapNotification(notification: {
  id: string;
  title: string;
  body: string;
  category: string;
  link: string | null;
  readAt: Date | null;
  createdAt: Date;
}): MobileNotification {
  return {
    id: notification.id,
    title: notification.title,
    body: notification.body,
    category: notification.category,
    link: notification.link,
    readAt: notification.readAt?.toISOString() ?? null,
    createdAt: notification.createdAt.toISOString(),
  };
}

export function mapBirthdayNote(note: {
  id: string;
  message: string;
  privacy: "PUBLIC" | "CELEBRANT_ONLY" | "ANONYMOUS";
  readAt: Date | null;
  createdAt: Date;
  expiresAt: Date;
  senderName?: string | null;
  recipientName?: string;
  recipientCampusKey?: string | null;
}): MobileBirthdayNote {
  return {
    id: note.id,
    message: note.message,
    senderName: note.senderName ?? null,
    privacy: note.privacy,
    readAt: note.readAt?.toISOString() ?? null,
    createdAt: note.createdAt.toISOString(),
    expiresAt: note.expiresAt.toISOString(),
    ...(note.recipientName ? { recipientName: note.recipientName } : {}),
    ...(note.recipientCampusKey !== undefined ? { recipientCampusKey: note.recipientCampusKey } : {}),
  };
}
