import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const page = () => readFileSync(join(process.cwd(), "src/app/admin/(protected)/leadership/page.tsx"), "utf8");

describe("campus leadership assignment page", () => {
  it("shows Main House, Unit Head and Family Head sections for each campus", () => {
    const source = page();
    expect(source).toContain("Main House Excos · {owner.key}");
    expect(source).toContain("Unit Heads · {owner.key}");
    expect(source).toContain("Family Heads · {owner.key}");
    expect(source).toContain("Other unit and family executives · {owner.key}");
    expect(source).toContain("includeAll={actor.isSuperAdmin}");
  });

  it("reuses the existing unit and family head assignment workflows", () => {
    const source = page();
    expect(source).toContain("assignUnitHeadAction");
    expect(source).toContain("removeUnitHeadAction");
    expect(source).toContain("assignFamilyHeadAction");
    expect(source).toContain("removeFamilyHeadAction");
    expect(source).toContain("canManageAdministrativeAssignments(actor, owner.campusId)");
    expect(source).toContain('name="campusId" value={owner.campusId}');
    expect(source).toContain('name="campusKey" value={owner.key}');
  });

  it("keeps heads out of the ordinary executive directory to avoid duplicate rows", () => {
    const source = page();
    expect(source).toContain('filter((membership) => membership.role !== "HEAD")');
    expect(source).toContain("family.headTerms[0]");
    expect(source).toContain('family.academicLevel === "500" ? "Family LC · FYB Cord" : "Family LC"');
    expect(source).not.toContain("leadershipRows");
  });

  it("uses campus-specific data rather than a global assignment list", () => {
    const source = page();
    expect(source).toContain("campusId: owner.campusId");
    expect(source).toContain("unit.findMany({");
    expect(source).toContain("campusFamily.findMany({");
    expect(source).toContain("councils.map(({ owner");
  });
});
