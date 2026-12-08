import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";

export interface ProgramAudienceSource {
  scope: string;
  campusId: string | null;
  unitId: string | null;
  familyId: string | null;
  dcgGroupId: string | null;
}

/**
 * The single source of truth for who counts toward a program's attendance.
 * It mirrors isEligibleForProgram so KPI denominators cannot drift from
 * the check-in/manual-marking rules.
 */
export function programAudienceWhere(program: ProgramAudienceSource): Prisma.UserWhereInput {
  switch (program.scope) {
    case "CAMPUS":
      return { status: "ACTIVE", campusId: program.campusId ?? "none" };
    case "UNIT":
      return {
        status: "ACTIVE",
        unitMemberships: { some: { unitId: program.unitId ?? "none", status: "ACTIVE" } },
      };
    case "FAMILY":
      return {
        status: "ACTIVE",
        familyMemberships: { some: { familyId: program.familyId ?? "none", status: "ACTIVE" } },
      };
    case "DCG":
      return {
        status: "ACTIVE",
        dcgMemberships: { some: { dcgGroupId: program.dcgGroupId ?? "none", status: "ACTIVE" } },
      };
    default:
      return { id: "none" };
  }
}

export const programAudienceSelect = {
  id: true,
  name: true,
  photoFileId: true,
  department: true,
  academicLevel: true,
  campus: { select: { key: true, name: true } },
} satisfies Prisma.UserSelect;

export type ProgramAudienceMember = Prisma.UserGetPayload<{ select: typeof programAudienceSelect }>;

export async function listProgramAudience(program: ProgramAudienceSource): Promise<ProgramAudienceMember[]> {
  return prisma.user.findMany({
    where: programAudienceWhere(program),
    select: programAudienceSelect,
    orderBy: { name: "asc" },
  });
}

export async function countProgramAudience(program: ProgramAudienceSource): Promise<number> {
  return prisma.user.count({ where: programAudienceWhere(program) });
}
