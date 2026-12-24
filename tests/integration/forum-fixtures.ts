import { prisma } from "@/lib/db/client";

const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export interface ForumScenario {
  campusId: string;
  identityId: string;
  familyId: string;
  headId: string;
  memberIds: string[];
  token: string;
}

export async function createForumScenario(options: {
  level?: string;
  members?: number;
  withHead?: boolean;
} = {}): Promise<ForumScenario> {
  const level = options.level ?? "200";
  const members = Math.max(1, options.members ?? 1);
  const token = `qa-forum-${suffix}-${Math.random().toString(36).slice(2, 6)}`;
  const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
  const identity = await prisma.familyIdentity.create({ data: { name: `QA Forum ${token}`, isPlaceholder: true } });
  const family = await prisma.campusFamily.create({
    data: {
      familyIdentityId: identity.id,
      campusId: campus.id,
      academicLevel: level,
      headCategory: "FORUM_HEAD",
    },
  });

  const users = await Promise.all(
    Array.from({ length: members }, (_, index) =>
      prisma.user.create({
        data: {
          name: `QA Forum Member ${token} ${index + 1}`,
          email: `qa-forum-${token}-${index + 1}@example.com`,
          campusId: campus.id,
          academicLevel: level,
          status: "ACTIVE",
        },
      }),
    ),
  );

  await Promise.all(
    users.map((user, index) =>
      prisma.familyMembership.create({
        data: { familyId: family.id, userId: user.id, role: index === 0 ? "HEAD" : "MEMBER", status: "ACTIVE" },
      }),
    ),
  );

  if (options.withHead !== false) {
    await prisma.familyHeadTerm.create({ data: { familyId: family.id, userId: users[0]!.id } });
  }

  return {
    campusId: campus.id,
    identityId: identity.id,
    familyId: family.id,
    headId: users[0]!.id,
    memberIds: users.map((user) => user.id),
    token,
  };
}

export async function cleanupForumScenario(scenario: ForumScenario): Promise<void> {
  await prisma.userTag.deleteMany({ where: { userId: { in: scenario.memberIds } } });
  await prisma.familyHeadTerm.deleteMany({ where: { familyId: scenario.familyId } });
  await prisma.familyMembership.deleteMany({ where: { familyId: scenario.familyId } });
  await prisma.familyMembershipApplication.deleteMany({ where: { familyId: scenario.familyId } });
  await prisma.auditLog.deleteMany({ where: { entityId: scenario.campusId, reason: { contains: scenario.token } } });
  await prisma.user.deleteMany({ where: { id: { in: scenario.memberIds } } });
  await prisma.campusFamily.deleteMany({ where: { id: scenario.familyId } });
  await prisma.familyIdentity.deleteMany({ where: { id: scenario.identityId } });
}
