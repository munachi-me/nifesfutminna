import { prisma } from "@/lib/db/client";
import { normalizeUsername } from "@/modules/registration/username";

export function normalizeMemberEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Case-insensitive member lookup. Email is the human-facing sign-in key, but
 * the immutable identity is always `User.id`.
 */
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
      username: true,
      usernameNormalized: true,
      onboardingCompletedAt: true,
      campusId: true,
      campus: { select: { key: true } },
    },
  });
}

/**
 * Single sign-in identifier: email addresses use the normalized email lookup,
 * everything else is treated as a case-insensitive username. The returned
 * account is always the canonical Better Auth user.
 */
export async function findAccountByIdentifier(identifier: string) {
  const value = identifier.trim();
  if (!value) return null;
  if (value.includes("@")) return findMemberByNormalizedEmail(value);
  return prisma.user.findUnique({
    where: { usernameNormalized: normalizeUsername(value) },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      username: true,
      usernameNormalized: true,
      onboardingCompletedAt: true,
      campusId: true,
      campus: { select: { key: true } },
    },
  });
}

export interface DuplicateMemberGroup {
  normalizedEmail: string;
  members: Array<{ id: string; name: string; email: string; campusKey: string | null; createdAt: Date }>;
}

/**
 * Identity evidence only: case/whitespace variants of the same email.
 * Similar names are deliberately not treated as duplicates, and this service
 * never merges or deletes records.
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
