import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getCampusPrisma } from "@/lib/db/client";
import { campusOwners, sumOwnerCounts } from "@/lib/db/campus-owner";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("owner-aware KPI counts", () => {
  let gkCampusId = "";
  let bossoCampusId = "";
  let gkIdentityId = "";
  let bossoIdentityId = "";
  let archivedIdentityId = "";
  let gkFamilyId = "";
  let bossoFamilyId = "";
  let archivedFamilyId = "";
  let gkUnitId = "";
  let bossoUnitId = "";
  let archivedUnitId = "";

  beforeAll(async () => {
    const gk = getCampusPrisma("GK");
    const bosso = getCampusPrisma("BOSSO");
    const [gkCampus, bossoCampus] = await Promise.all([
      gk.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      bosso.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
    ]);
    gkCampusId = gkCampus.id;
    bossoCampusId = bossoCampus.id;

    const [gkIdentity, bossoIdentity, archivedIdentity] = await Promise.all([
      gk.familyIdentity.create({ data: { name: `QA KPI Forum ${suffix}` } }),
      bosso.familyIdentity.create({ data: { name: `QA KPI Forum ${suffix}` } }),
      gk.familyIdentity.create({ data: { name: `QA KPI Archived Forum ${suffix}` } }),
    ]);
    gkIdentityId = gkIdentity.id;
    bossoIdentityId = bossoIdentity.id;
    archivedIdentityId = archivedIdentity.id;
    const [gkFamily, bossoFamily, archivedFamily] = await Promise.all([
      gk.campusFamily.create({ data: { familyIdentityId: gkIdentity.id, campusId: gkCampus.id, academicLevel: "200", isActive: true } }),
      bosso.campusFamily.create({ data: { familyIdentityId: bossoIdentity.id, campusId: bossoCampus.id, academicLevel: "200", isActive: true } }),
      gk.campusFamily.create({ data: { familyIdentityId: archivedIdentity.id, campusId: gkCampus.id, academicLevel: "300", isActive: false } }),
    ]);
    gkFamilyId = gkFamily.id;
    bossoFamilyId = bossoFamily.id;
    archivedFamilyId = archivedFamily.id;

    const [gkUnit, bossoUnit, archivedUnit] = await Promise.all([
      gk.unit.create({ data: { campusId: gkCampus.id, key: `QA_KPI_${suffix}`, name: `QA KPI Unit ${suffix}`, headDesignation: "QA Cord", isActive: true } }),
      bosso.unit.create({ data: { campusId: bossoCampus.id, key: `QA_KPI_${suffix}`, name: `QA KPI Unit ${suffix}`, headDesignation: "QA Cord", isActive: true } }),
      gk.unit.create({ data: { campusId: gkCampus.id, key: `QA_KPI_OLD_${suffix}`, name: `QA KPI Archived Unit ${suffix}`, headDesignation: "QA Cord", isActive: false } }),
    ]);
    gkUnitId = gkUnit.id;
    bossoUnitId = bossoUnit.id;
    archivedUnitId = archivedUnit.id;
  });

  afterAll(async () => {
    const gk = getCampusPrisma("GK");
    const bosso = getCampusPrisma("BOSSO");
    await Promise.all([
      gk.campusFamily.deleteMany({ where: { id: { in: [gkFamilyId, archivedFamilyId] } } }),
      bosso.campusFamily.deleteMany({ where: { id: bossoFamilyId } }),
      gk.unit.deleteMany({ where: { id: { in: [gkUnitId, archivedUnitId] } } }),
      bosso.unit.deleteMany({ where: { id: bossoUnitId } }),
    ]);
    if (gkIdentityId) await gk.familyIdentity.deleteMany({ where: { id: { in: [gkIdentityId, archivedIdentityId] } } });
    if (bossoIdentityId) await bosso.familyIdentity.deleteMany({ where: { id: bossoIdentityId } });
  });

  it("counts each campus owner once and keeps same-name records distinct", async () => {
    const owners = await campusOwners();
    expect(owners.map((owner) => owner.key).sort()).toEqual(["BOSSO", "GK"]);

    const gkForums = await sumOwnerCounts(({ key, db, campusId }) =>
      key === "GK" ? db.campusFamily.count({ where: { campusId, isActive: true } }) : Promise.resolve(0),
    );
    const bossoForums = await sumOwnerCounts(({ key, db, campusId }) =>
      key === "BOSSO" ? db.campusFamily.count({ where: { campusId, isActive: true } }) : Promise.resolve(0),
    );
    const allForums = await sumOwnerCounts(({ db, campusId }) =>
      db.campusFamily.count({ where: { campusId, isActive: true } }),
    );

    expect(allForums).toBe(gkForums + bossoForums);
    expect(gkForums).toBeGreaterThanOrEqual(1);
    expect(bossoForums).toBeGreaterThanOrEqual(1);
    expect(allForums).toBeGreaterThanOrEqual(2);
    // The archived GK forum is excluded, while the same-name Bosso forum is kept.
    const activeGkWithName = await getCampusPrisma("GK").campusFamily.count({
      where: { campusId: gkCampusId, familyIdentityId: gkIdentityId, isActive: true },
    });
    const activeBossoWithName = await getCampusPrisma("BOSSO").campusFamily.count({
      where: { campusId: bossoCampusId, familyIdentityId: bossoIdentityId, isActive: true },
    });
    expect(activeGkWithName).toBe(1);
    expect(activeBossoWithName).toBe(1);
  });

  it("does not double-count a legacy campus copy in another database", async () => {
    const owners = await campusOwners();
    const total = await sumOwnerCounts(({ db, campusId }) =>
      db.unit.count({ where: { campusId, isActive: true } }),
    );
    const perOwner = await Promise.all(owners.map(({ db, campusId }) =>
      db.unit.count({ where: { campusId, isActive: true } }),
    ));
    expect(total).toBe(perOwner.reduce((sum, count) => sum + count, 0));
    expect(total).toBeLessThan(
      (await getCampusPrisma("GK").unit.count({ where: { isActive: true } })) +
      (await getCampusPrisma("BOSSO").unit.count({ where: { isActive: true } })),
    );
  });
});
