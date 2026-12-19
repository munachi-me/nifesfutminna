/**
 * Seeds safe reference data only: campuses, permission catalog, roles and
 * default templates, designations, Main House positions, units, family
 * identities/groups and reference lists. It never creates students or fake
 * members. Idempotent: safe to run repeatedly.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/db/client";
import {
  PERMISSIONS,
  ROLE_KEYS,
  ROLE_NAMES,
  DEFAULT_ROLE_PERMISSIONS,
  type RoleKey,
} from "../src/lib/rbac/permissions";
import {
  CARDINAL_PROGRAMS,
  DESIGNATION_NAMES,
  FAMILIES,
  MAIN_HOUSE_POSITIONS,
  UNITS,
  type DesignationKey,
} from "../src/lib/rbac/designations";


const TAG_KINDS: Record<DesignationKey, Prisma.TagCreateInput["kind"]> = {
  PRESIDENT: "MAIN_HOUSE",
  VICE_PRESIDENT: "MAIN_HOUSE",
  GENERAL_SECRETARY: "MAIN_HOUSE",
  ASSISTANT_GENERAL_SECRETARY: "MAIN_HOUSE",
  FINANCIAL_SECRETARY: "MAIN_HOUSE",
  TREASURER: "MAIN_HOUSE",
  SISTER_WELFARE_CORD: "MAIN_HOUSE",
  BROTHERS_CORD: "MAIN_HOUSE",
  ASSISTANT_BROTHERS_CORD: "ASSISTANT_CORD",
  ASSISTANT_SISTERS_CORD: "ASSISTANT_CORD",
  FYB_CORD: "FYB_CORD",
  UNIT_HEAD: "UNIT_HEAD",
  FAMILY_HEAD: "FAMILY_HEAD",
  UNIT_EXECUTIVE: "UNIT_EXCO",
  FAMILY_EXECUTIVE: "FAMILY_EXCO",
};

async function main() {
  const campusSeeds = [
    { key: "GK", name: "Gidan Kwano", sortOrder: 1 },
    { key: "BOSSO", name: "Bosso", sortOrder: 2 },
  ];
  const campuses = await Promise.all(
    campusSeeds.map((c) => prisma.campus.upsert({ where: { key: c.key }, update: { name: c.name, sortOrder: c.sortOrder }, create: c })),
  );

  for (const key of PERMISSIONS) {
    await prisma.permission.upsert({ where: { key }, update: {}, create: { key } });
  }

  for (const roleKey of ROLE_KEYS) {
    const role = await prisma.role.upsert({
      where: { key: roleKey },
      update: { name: ROLE_NAMES[roleKey] },
      create: { key: roleKey, name: ROLE_NAMES[roleKey], isSystem: true },
    });
    const permissions = await prisma.permission.findMany({
      where: { key: { in: [...DEFAULT_ROLE_PERMISSIONS[roleKey as RoleKey]] } },
    });
    for (const permission of permissions) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
  }

  for (const [key, name] of Object.entries(DESIGNATION_NAMES)) {
    await prisma.tag.upsert({
      where: { key },
      update: { name, kind: TAG_KINDS[key as DesignationKey] },
      create: { key, name, kind: TAG_KINDS[key as DesignationKey] },
    });
  }

  for (const campus of campuses) {
    for (const position of MAIN_HOUSE_POSITIONS) {
      await prisma.campusLeadershipPosition.upsert({
        where: { campusId_key: { campusId: campus.id, key: position.key } },
        update: {
          title: position.title,
          sortOrder: position.sortOrder,
          category: "MAIN_HOUSE",
          countsAsMainHouse: true,
          genderEligibility:
            position.key === "BROTHERS_CORD" ? "MALE" : position.key === "SISTERS_WELFARE_CORD" ? "FEMALE" : null,
        },
        create: {
          campusId: campus.id,
          key: position.key,
          title: position.title,
          sortOrder: position.sortOrder,
          category: "MAIN_HOUSE",
          countsAsMainHouse: true,
          genderEligibility:
            position.key === "BROTHERS_CORD" ? "MALE" : position.key === "SISTERS_WELFARE_CORD" ? "FEMALE" : null,
        },
      });
    }

    for (const unit of UNITS) {
      await prisma.unit.upsert({
        where: { campusId_key: { campusId: campus.id, key: unit.key } },
        update: {
          name: unit.name,
          headDesignation: unit.headDesignation,
          alias: unit.alias,
          headCategory: "UNIT_HEAD",
          headCountsAsMainHouse: true,
        },
        create: {
          campusId: campus.id,
          key: unit.key,
          name: unit.name,
          headDesignation: unit.headDesignation,
          alias: unit.alias,
          headCategory: "UNIT_HEAD",
          headCountsAsMainHouse: true,
        },
      });
    }
  }

  for (const family of FAMILIES) {
    const identity = await prisma.familyIdentity.upsert({
      where: { name: family.name },
      update: { isPlaceholder: family.isPlaceholder },
      create: { name: family.name, isPlaceholder: family.isPlaceholder },
    });
    for (const campus of campuses) {
      await prisma.campusFamily.upsert({
        where: { familyIdentityId_campusId: { familyIdentityId: identity.id, campusId: campus.id } },
        update: { academicLevel: family.level, headCategory: "FORUM_HEAD" },
        create: { familyIdentityId: identity.id, campusId: campus.id, academicLevel: family.level, headCategory: "FORUM_HEAD" },
      });
    }
  }

  const serviceCatalog = [
    { unitKey: "PRESS_MEDIA", name: "Media coverage", description: "Photo, video-free coverage and press reporting for an event." },
    { unitKey: "TECHNICAL", name: "Technical support", description: "Sound, lighting and technical support for an event." },
    { unitKey: "CHOIR", name: "Music ministry", description: "Choir ministration at an event." },
    { unitKey: "USHERING", name: "Ushering support", description: "Ushering and protocol support for an event." },
    { unitKey: "DRAMA", name: "Drama ministration", description: "Drama presentation at an event." },
  ];
  for (const campus of campuses) {
    for (const item of serviceCatalog) {
      const unit = await prisma.unit.findUnique({
        where: { campusId_key: { campusId: campus.id, key: item.unitKey } },
      });
      if (!unit) continue;
      await prisma.serviceType.upsert({
        where: { unitId_name: { unitId: unit.id, name: item.name } },
        update: { description: item.description },
        create: { unitId: unit.id, name: item.name, description: item.description },
      });
    }
  }

  await prisma.systemSetting.upsert({
    where: { key: "reference.cardinal_programs" },
    update: { value: [...CARDINAL_PROGRAMS] },
    create: {
      key: "reference.cardinal_programs",
      value: [...CARDINAL_PROGRAMS],
      description: "Reference names only. Programs and announcements use free-text titles.",
    },
  });

  console.log("Seed complete: campuses, permissions, roles, designations, positions, units, families, service types.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
