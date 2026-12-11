import { prisma } from "@/lib/db/client";

export function normalizeMemberEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function findMemberByNormalizedEmail(email: string) {
  const normalized = normalizeMemberEmail(email);
  if (!normalized) return null;
  return prisma.user.findFirst({
    where: { email: { equals: normalized, mode: "insensitive" } },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      campusId: true,
      campus: { select: { key: true } },
    },
  });
}

export interface CampusTransferResult {
  ok: boolean;
  changed?: boolean;
  userId?: string;
  campusId?: string;
  campusKey?: string;
  reason?: string;
}

/**
 * Campus is an organisational attribute, never part of member identity.
 * The user id and every related record stay untouched; only the home campus
 * and the member role assignment's campus scope move.
 */
export async function transferMemberCampus(params: {
  userId: string;
  campusId: string;
  actorId: string;
  reason?: string | null;
}): Promise<CampusTransferResult> {
  return prisma.$transaction(async (tx) => {
    const [member, campus] = await Promise.all([
      tx.user.findUnique({
        where: { id: params.userId },
        select: { id: true, name: true, email: true, campusId: true },
      }),
      tx.campus.findUnique({
        where: { id: params.campusId },
        select: { id: true, key: true, name: true },
      }),
    ]);

    if (!member) return { ok: false, reason: "MEMBER_NOT_FOUND" };
    if (!campus) return { ok: false, reason: "CAMPUS_NOT_FOUND" };
    if (member.campusId === campus.id) {
      return { ok: true, changed: false, userId: member.id, campusId: campus.id, campusKey: campus.key };
    }

    await tx.user.update({
      where: { id: member.id },
      data: { campusId: campus.id },
    });

    await tx.roleAssignment.updateMany({
      where: { userId: member.id, role: { key: "MEMBER" } },
      data: { campusId: campus.id },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.actorId,
        actorType: "USER",
        action: "member.campus.transfer",
        entityType: "User",
        entityId: member.id,
        before: { campusId: member.campusId },
        after: { campusId: campus.id, campusKey: campus.key },
        reason: params.reason?.trim() || "Member home campus changed",
      },
    });

    return { ok: true, changed: true, userId: member.id, campusId: campus.id, campusKey: campus.key };
  });
}

export interface DuplicateMemberGroup {
  normalizedEmail: string;
  members: Array<{ id: string; name: string; email: string; campusKey: string | null; createdAt: Date }>;
}

/**
 * Identity evidence only: case/whitespace variants of the same email.
 * Similar names are deliberately not treated as duplicates.
 */
export async function findPotentialDuplicateMembers(): Promise<DuplicateMemberGroup[]> {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      campus: { select: { key: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const groups = new Map<string, DuplicateMemberGroup["members"]>();
  for (const user of users) {
    const key = normalizeMemberEmail(user.email);
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push({
      id: user.id,
      name: user.name,
      email: user.email,
      campusKey: user.campus?.key ?? null,
      createdAt: user.createdAt,
    });
    groups.set(key, list);
  }

  return [...groups.entries()]
    .filter(([, members]) => members.length > 1)
    .map(([normalizedEmail, members]) => ({ normalizedEmail, members }));
}
