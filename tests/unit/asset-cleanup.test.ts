import { describe, expect, it } from "vitest";
import { isPersonalAsset } from "@/modules/files/asset-cleanup.service";

const base = {
  category: "DOCUMENT",
  announcementId: null,
  programId: null,
  scopeUnitId: null,
  scopeFamilyId: null,
  scopeCampusId: null,
};

describe("account deletion asset selection", () => {
  it("treats profile photos as personal", () => {
    expect(isPersonalAsset({ ...base, category: "PROFILE_PHOTO" })).toBe(true);
  });

  it("treats unreferenced uploads as personal", () => {
    expect(isPersonalAsset(base)).toBe(true);
  });

  it("preserves announcement and program attachments", () => {
    expect(isPersonalAsset({ ...base, announcementId: "a1" })).toBe(false);
    expect(isPersonalAsset({ ...base, programId: "p1" })).toBe(false);
  });

  it("preserves unit, family and campus scoped documents", () => {
    expect(isPersonalAsset({ ...base, scopeUnitId: "u1" })).toBe(false);
    expect(isPersonalAsset({ ...base, scopeFamilyId: "f1" })).toBe(false);
    expect(isPersonalAsset({ ...base, scopeCampusId: "c1" })).toBe(false);
  });
});
