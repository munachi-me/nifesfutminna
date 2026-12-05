import { describe, expect, it } from "vitest";
import {
  canSelfReassignFamily,
  canTransitionApplication,
  familyMatchesCohort,
  multipleUnitMembershipsAllowed,
  oneFamilyAtATime,
  unitDecisionAffectsGeneralMembership,
} from "@/modules/membership/membership.rules";

describe("membership rules", () => {
  it("allows multiple unit memberships", () => {
    expect(multipleUnitMembershipsAllowed()).toBe(true);
  });
  it("matches a family to the member cohort", () => {
    expect(familyMatchesCohort("300", "300")).toBe(true);
    expect(familyMatchesCohort("300", "400")).toBe(false);
    expect(familyMatchesCohort("300", null)).toBe(false);
  });
  it("keeps one family at a time and forbids self reassignment", () => {
    expect(oneFamilyAtATime()).toBe(true);
    expect(canSelfReassignFamily()).toBe(false);
  });
  it("unit decisions never affect general membership", () => {
    expect(unitDecisionAffectsGeneralMembership()).toBe(false);
  });
  it("only pending applications can be decided", () => {
    expect(canTransitionApplication("PENDING", "APPROVED")).toBe(true);
    expect(canTransitionApplication("PENDING", "REJECTED")).toBe(true);
    expect(canTransitionApplication("PENDING", "WITHDRAWN")).toBe(true);
    expect(canTransitionApplication("APPROVED", "REJECTED")).toBe(false);
  });
});
