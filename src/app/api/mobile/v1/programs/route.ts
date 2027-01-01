import { prisma } from "@/lib/db/client";
import { isMobileResponse, mapProgram, mobileJson, requireMobileActor } from "@/lib/api/mobile";

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const memberships = await prisma.user.findUniqueOrThrow({
    where: { id: session.actor.id },
    select: {
      unitMemberships: { where: { status: "ACTIVE" }, select: { unitId: true } },
      familyMemberships: { where: { status: "ACTIVE" }, select: { familyId: true } },
      dcgMemberships: { where: { status: "ACTIVE" }, select: { dcgGroupId: true } },
    },
  });
  const unitIds = memberships.unitMemberships.map((membership) => membership.unitId);
  const familyIds = memberships.familyMemberships.map((membership) => membership.familyId);
  const dcgIds = memberships.dcgMemberships.map((membership) => membership.dcgGroupId);

  const programs = await prisma.program.findMany({
    where: {
      status: { in: ["SCHEDULED", "ONGOING"] },
      startsAt: { gte: new Date() },
      OR: [
        { scope: "BOTH_CAMPUSES" },
        { scope: "CAMPUS", campusId: session.actor.campusId ?? "none" },
        { scope: "UNIT", unitId: { in: unitIds.length ? unitIds : ["none"] } },
        { scope: "FAMILY", familyId: { in: familyIds.length ? familyIds : ["none"] } },
        { scope: "DCG", dcgGroupId: { in: dcgIds.length ? dcgIds : ["none"] } },
      ],
    },
    include: {
      campus: { select: { name: true } },
      registrations: { where: { userId: session.actor.id }, select: { userId: true } },
    },
    orderBy: { startsAt: "asc" },
    take: 50,
  });
  return mobileJson({ programs: programs.map((program) => mapProgram(program, session.actor.id)) });
}
