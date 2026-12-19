import { prisma } from "../src/lib/db/client";
import { getActivePositionAssignments } from "../src/modules/positions/position-assignments.service";

type Finding = {
  userId: string;
  reason: string;
  positions: Array<{ category: string; title: string; unitId: string | null; familyId: string | null }>;
};

async function main() {
  const [ledgerUsers, campusUsers, unitUsers, familyHeadUsers, familyExecUsers] = await Promise.all([
    prisma.executiveAssignment.findMany({ where: { status: "ACTIVE" }, select: { userId: true } }),
    prisma.leadershipAssignment.findMany({
      where: { OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: new Date() } }] },
      select: { userId: true },
    }),
    prisma.unitMembership.findMany({
      where: { status: "ACTIVE", role: { in: ["HEAD", "EXECUTIVE"] } },
      select: { userId: true },
    }),
    prisma.familyHeadTerm.findMany({ where: { endedAt: null }, select: { userId: true } }),
    prisma.familyMembership.findMany({
      where: { status: "ACTIVE", role: "EXECUTIVE" },
      select: { userId: true },
    }),
  ]);

  const userIds = [
    ...new Set([
      ...ledgerUsers.map((row) => row.userId),
      ...campusUsers.map((row) => row.userId),
      ...unitUsers.map((row) => row.userId),
      ...familyHeadUsers.map((row) => row.userId),
      ...familyExecUsers.map((row) => row.userId),
    ]),
  ].sort();

  const findings: Finding[] = [];
  let missingLedger = 0;

  for (const userId of userIds) {
    const positions = await getActivePositionAssignments(prisma, userId);
    const mainHouse = positions.filter((position) => position.countsAsMainHouse);
    const campusMainHouse = mainHouse.filter((position) => !position.isUnitHead && !position.isUnitExco);
    const unitPositions = positions.filter((position) => position.isUnitHead || position.isUnitExco);
    const forumHeads = positions.filter((position) => position.isForumHead);
    const shape = (rows: typeof positions) =>
      rows.map((position) => ({
        category: position.category,
        title: position.title,
        unitId: position.unitId ?? null,
        familyId: position.familyId ?? null,
      }));

    if (campusMainHouse.length > 1) {
      findings.push({ userId, reason: "MULTIPLE_CAMPUS_MAIN_HOUSE", positions: shape(campusMainHouse) });
    }
    if (mainHouse.length > 0 && unitPositions.length > 0) {
      findings.push({ userId, reason: "MAIN_HOUSE_UNIT_CONFLICT", positions: shape([...mainHouse, ...unitPositions]) });
    }
    if (unitPositions.length > 1) {
      findings.push({ userId, reason: "MULTIPLE_UNIT_POSITIONS", positions: shape(unitPositions) });
    }
    if (forumHeads.length > 1) {
      findings.push({ userId, reason: "MULTIPLE_FORUM_HEADS", positions: shape(forumHeads) });
    }

    const ledgerRows = await prisma.executiveAssignment.findMany({
      where: { userId, status: "ACTIVE" },
      select: { id: true, sourceType: true, sourceId: true },
    });
    const ledgerKeys = new Set(ledgerRows.map((row) => `${row.sourceType}:${row.sourceId ?? "none"}`));
    if (
      positions.some(
        (position) =>
          position.sourceType !== "ASSISTANT_CORD" &&
          !ledgerKeys.has(`${position.sourceType}:${position.sourceId ?? "none"}`),
      )
    ) {
      missingLedger += 1;
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    activePositionUsers: userIds.length,
    conflicts: findings,
    missingLedgerUsers: missingLedger,
    note:
      "Read-only audit. Existing conflicts are preserved. Use the member, unit, family and campus administration pages to end the older appointment explicitly before assigning a replacement.",
  };
  console.log(JSON.stringify(report, null, 2));
  if (findings.length > 0) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
