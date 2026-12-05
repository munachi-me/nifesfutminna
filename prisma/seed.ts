/**
 * Seed ONLY safe reference data (spec 14): campuses, permission catalog,
 * roles + default permission templates, configurable leadership positions,
 * family identities. NEVER seed fake students or legacy data.
 */
import { PrismaClient } from "@prisma/client";
import { PERMISSIONS, ROLE_KEYS, DEFAULT_ROLE_PERMISSIONS } from "../src/lib/rbac/permissions";

const prisma = new PrismaClient();

async function main() {
  const gk = await prisma.campus.upsert({
    where: { key: "GK" },
    update: {},
    create: { key: "GK", name: "Gidan Kwano" },
  });
  await prisma.campus.upsert({ where: { key: "BOSSO" }, update: {}, create: { key: "BOSSO", name: "Bosso" } });

  for (const key of PERMISSIONS) {
    await prisma.permission.upsert({ where: { key }, update: {}, create: { key } });
  }

  for (const roleKey of ROLE_KEYS) {
    const role = await prisma.role.upsert({
      where: { key: roleKey },
      update: {},
      create: { key: roleKey, name: roleKey.replaceAll("_", " ").toLowerCase(), isSystem: true },
    });
    const perms = DEFAULT_ROLE_PERMISSIONS[roleKey];
    for (const p of perms) {
      const perm = await prisma.permission.findUnique({ where: { key: p } });
      if (perm) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
          update: {},
          create: { roleId: role.id, permissionId: perm.id },
        });
      }
    }
  }

  // Configurable leadership positions (spec 5.2/5.3 - exact roster is an open decision)
  await prisma.campusLeadershipPosition.upsert({
    where: { id: "seed-gk-president" },
    update: {},
    create: { id: "seed-gk-president", campusId: gk.id, title: "Campus President" },
  });
  await prisma.campusLeadershipPosition.upsert({
    where: { id: "seed-gk-gensec" },
    update: {},
    create: { id: "seed-gk-gensec", campusId: gk.id, title: "General Secretary" },
  });
  await prisma.campusLeadershipPosition.upsert({
    where: { id: "seed-gk-followup" },
    update: {},
    create: { id: "seed-gk-followup", campusId: gk.id, title: "Follow-up Secretary" },
  });

  // Example family identity (structure only, no campus groups created for fake members)
  await prisma.familyIdentity.upsert({ where: { name: "Glory Family" }, update: {}, create: { name: "Glory Family" } });

  console.log("Seed complete: campuses, permissions, roles, leadership positions, family identity.");
}

main().finally(() => prisma.$disconnect());
