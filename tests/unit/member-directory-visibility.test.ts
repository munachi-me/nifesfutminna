import { describe, expect, it } from "vitest";
import { memberVisibility } from "@/modules/members/member.service";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";

function actor(overrides: Partial<Actor> & { assignments?: Actor["assignments"] }): Actor {
  return {
    id: "actor",
    status: "ACTIVE",
    campusId: "campus-gk",
    campusKey: "GK",
    assignments: [],
    ...overrides,
  };
}

function assignment(scopeType: "SYSTEM" | "CAMPUS" | "UNIT" | "FAMILY", permissions: PermissionKey[], ids: Record<string, string> = {}): Actor["assignments"][number] {
  return {
    roleId: "role",
    roleKey: "CAMPUS_PRESIDENT",
    scopeType,
    campusId: ids.campusId ?? null,
    unitId: ids.unitId ?? null,
    familyId: ids.familyId ?? null,
    dcgGroupId: null,
    genderScope: null,
    effectiveFrom: new Date(0),
    effectiveUntil: null,
    permissions,
  };
}

describe("member directory visibility", () => {
  it("gives the Super Administrator every campus without a database role", () => {
    expect(memberVisibility(actor({ isSuperAdmin: true }))).toEqual({
      allCampuses: true,
      campusIds: [],
      unitIds: [],
      familyIds: [],
      genders: [],
    });
  });

  it("limits a campus administrator to the assigned campus", () => {
    const visibility = memberVisibility(actor({ assignments: [assignment("CAMPUS", ["members:read"], { campusId: "campus-gk" })] }));
    expect(visibility.allCampuses).toBe(false);
    expect(visibility.campusIds).toEqual(["campus-gk"]);
    expect(visibility.genders).toEqual([]);
  });

  it("limits a Unit Head to the unit, not the whole campus", () => {
    const visibility = memberVisibility(actor({ assignments: [assignment("UNIT", ["members:read"], { unitId: "unit-prayer" })] }));
    expect(visibility.campusIds).toEqual([]);
    expect(visibility.unitIds).toEqual(["unit-prayer"]);
  });

  it("limits a Forum Head to the forum", () => {
    const visibility = memberVisibility(actor({ assignments: [assignment("FAMILY", ["members:read"], { familyId: "family-parah" })] }));
    expect(visibility.campusIds).toEqual([]);
    expect(visibility.familyIds).toEqual(["family-parah"]);
  });

  it("enforces the Brothers Cord gender restriction on the server", () => {
    const visibility = memberVisibility(actor({ assignments: [assignment("CAMPUS", ["members:read.brothers"], { campusId: "campus-gk" })] }));
    expect(visibility.campusIds).toEqual(["campus-gk"]);
    expect(visibility.genders).toEqual(["MALE"]);
  });

  it("enforces the Sisters and Welfare Cord gender restriction on the server", () => {
    const visibility = memberVisibility(actor({ assignments: [assignment("CAMPUS", ["members:read.sisters"], { campusId: "campus-gk" })] }));
    expect(visibility.campusIds).toEqual(["campus-gk"]);
    expect(visibility.genders).toEqual(["FEMALE"]);
  });

  it("returns no records when the actor has no member permission", () => {
    expect(memberVisibility(actor({ assignments: [assignment("CAMPUS", ["announcements:manage"], { campusId: "campus-gk" })] }))).toEqual({
      allCampuses: false,
      campusIds: [],
      unitIds: [],
      familyIds: [],
      genders: [],
    });
  });
});
