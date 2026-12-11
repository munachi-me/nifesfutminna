import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { parseBirthdayInput } from "@/modules/birthdays/birthday.rules";

export const ACADEMIC_LEVELS = ["100", "200", "300", "400", "500"] as const;
export type AcademicLevel = (typeof ACADEMIC_LEVELS)[number];

export function normalizeAcademicLevel(value: string | null | undefined): AcademicLevel | null {
  if (!value) return null;
  const digits = value.replace(/[^0-9]/g, "").slice(0, 3);
  return (ACADEMIC_LEVELS as readonly string[]).includes(digits) ? (digits as AcademicLevel) : null;
}

export function normalizeGender(value: string | null | undefined): "MALE" | "FEMALE" | null {
  const upper = (value ?? "").toUpperCase();
  if (upper === "MALE" || upper === "M") return "MALE";
  if (upper === "FEMALE" || upper === "F") return "FEMALE";
  return null;
}

/**
 * Case-insensitive account lookup — the single guard used by sign-up and
 * sign-in campus routing. Email uniqueness is normalized at every write and
 * checked without case sensitivity so one person can never hold two member
 * identities through case variants.
 */
export async function findAccountByEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  return prisma.user.findFirst({
    where: { email: { equals: normalized, mode: "insensitive" } },
    include: { campus: { select: { key: true } } },
  });
}

/**
 * Completes a Better Auth sign-up. General membership is active immediately:
 * no administrator approval. The member dashboard still requires the email
 * verification code sent by Better Auth.
 */
export async function completeRegistration(params: {
  userId: string;
  name: string;
  email: string;
  campusKey?: string | null;
  gender?: string | null;
  phone?: string | null;
  department?: string | null;
  academicLevel?: string | null;
  location?: string | null;
  matricNumber?: string | null;
  birthdayDay?: number | string | null;
  birthdayMonth?: number | string | null;
}): Promise<{ campusId: string | null; familyApplicationCreated: boolean }> {
  const campus = params.campusKey
    ? await prisma.campus.findUnique({ where: { key: params.campusKey.toUpperCase() } })
    : null;
  const level = normalizeAcademicLevel(params.academicLevel);
  const gender = normalizeGender(params.gender);
  const birthday = parseBirthdayInput(params.birthdayDay, params.birthdayMonth);
  if (!birthday.ok || !birthday.birthday) throw new Error("INVALID_BIRTHDAY");

  await prisma.user.update({
    where: { id: params.userId },
    data: {
      status: "ACTIVE",
      isGraduate: false,
      campusId: campus?.id ?? null,
      gender,
      phone: params.phone ?? null,
      department: params.department ?? null,
      academicLevel: level,
      location: params.location ?? null,
      matricNumber: params.matricNumber ?? null,
      birthdayDay: birthday.birthday.day,
      birthdayMonth: birthday.birthday.month,
    },
  });

  const memberRole = await prisma.role.findUnique({ where: { key: "MEMBER" } });
  if (memberRole) {
    await prisma.roleAssignment.upsert({
      where: { id: `member-${params.userId}` },
      update: { campusId: campus?.id ?? null },
      create: {
        id: `member-${params.userId}`,
        userId: params.userId,
        roleId: memberRole.id,
        scopeType: "CAMPUS",
        campusId: campus?.id ?? null,
      },
    });
  }

  // The member belongs to the family of their forum. Membership still needs
  // Family LC approval, so a pending application is created automatically.
  let familyApplicationCreated = false;
  if (campus && level) {
    const family = await prisma.campusFamily.findFirst({
      where: { campusId: campus.id, academicLevel: level, isActive: true },
    });
    if (family) {
      const existingMembership = await prisma.familyMembership.findUnique({
        where: { familyId_userId: { familyId: family.id, userId: params.userId } },
      });
      const existingApplication = await prisma.familyMembershipApplication.findFirst({
        where: { familyId: family.id, userId: params.userId, status: "PENDING" },
      });
      if (!existingMembership && !existingApplication) {
        await prisma.familyMembershipApplication.create({
          data: { familyId: family.id, userId: params.userId, note: "Forum family application (automatic)" },
        });
        familyApplicationCreated = true;
      }
    }
  }

  await recordAudit({
    actorId: params.userId,
    action: "membership.general.activate",
    entityType: "User",
    entityId: params.userId,
    after: { campus: params.campusKey ?? null, academicLevel: level, familyApplicationCreated },
  });

  return { campusId: campus?.id ?? null, familyApplicationCreated };
}
