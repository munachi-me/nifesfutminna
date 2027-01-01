import { prisma } from "@/lib/db/client";
import { listDcgCellsForMember } from "@/modules/dcg/dcg.service";
import {
  isMobileResponse,
  mobileJson,
  mobileUserForId,
  requireMobileActor,
} from "@/lib/api/mobile";

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;

  const [user, units, families, dcgGroups, pendingUnitApplications, pendingFamilyApplications] = await Promise.all([
    mobileUserForId(session.actor.id, session.actor),
    prisma.unit.findMany({
      where: { campusId: session.actor.campusId ?? "none", isActive: true },
      include: {
        memberships: { where: { status: "ACTIVE" }, select: { id: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: { campusId: session.actor.campusId ?? "none", isActive: true },
      include: {
        identity: { select: { name: true, isPlaceholder: true } },
        headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
        memberships: { where: { status: "ACTIVE" }, select: { id: true } },
      },
      orderBy: { academicLevel: "asc" },
    }),
    listDcgCellsForMember(session.actor),
    prisma.unitMembershipApplication.findMany({
      where: { userId: session.actor.id, status: "PENDING" },
      select: { id: true, unitId: true },
    }),
    prisma.familyMembershipApplication.findMany({
      where: { userId: session.actor.id, status: "PENDING" },
      select: { id: true, familyId: true },
    }),
  ]);

  if (!user) return mobileJson({ error: "ACCOUNT_UNAVAILABLE" }, { status: 404 });

  return mobileJson({
    user,
    units: units.map((unit) => {
      const membership = user.units.find((item) => item.id === unit.id);
      return {
        id: unit.id,
        name: unit.name,
        alias: unit.alias,
        headDesignation: unit.headDesignation,
        description: unit.description,
        memberCount: unit.memberships.length,
        membershipStatus: membership?.status ?? null,
        role: membership?.role ?? null,
        pendingApplicationId: pendingUnitApplications.find((application) => application.unitId === unit.id)?.id ?? null,
      };
    }),
    families: families.map((family) => {
      const membership = user.families.find((item) => item.id === family.id);
      return {
        id: family.id,
        name: family.identity.name,
        isPlaceholder: family.identity.isPlaceholder,
        level: family.academicLevel,
        headName: family.headTerms[0]?.user.name ?? null,
        memberCount: family.memberships.length,
        membershipStatus: membership?.status ?? null,
        role: membership?.role ?? null,
        pendingApplicationId: pendingFamilyApplications.find((application) => application.familyId === family.id)?.id ?? null,
        fybCord: family.academicLevel === "500" && Boolean(family.headTerms[0]),
      };
    }),
    dcgGroups: dcgGroups.map((group) => ({
      id: group.id,
      name: group.name,
      locationName: group.locationName,
      description: group.description,
      memberCount: group.memberCount,
      membershipStatus: group.membershipStatus,
    })),
  });
}
