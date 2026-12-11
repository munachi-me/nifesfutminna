import { describe, expect, it } from "vitest";
import {
  DESIGNATION,
  DESIGNATION_NAMES,
  MAIN_HOUSE_POSITIONS,
  UNITS,
  designationsForFamilyHead,
  designationsForPosition,
  designationsForUnitHead,
} from "@/lib/rbac/designations";
import { displayUserTag } from "@/lib/rbac/tag-display";

const campus = (key: string) => ({ key });

describe("approved designation tags", () => {
  it("uses the approved Main House labels and campus abbreviation", () => {
    expect(
      displayUserTag({ tag: { key: DESIGNATION.PRESIDENT, name: DESIGNATION_NAMES.PRESIDENT }, campus: campus("GK") }),
    ).toBe("President GK");
    expect(
      displayUserTag({ tag: { key: DESIGNATION.VICE_PRESIDENT, name: DESIGNATION_NAMES.VICE_PRESIDENT }, campus: campus("BOSSO") }),
    ).toBe("Vice President BOSSO");
    expect(
      displayUserTag({
        tag: { key: DESIGNATION.ASSISTANT_GENERAL_SECRETARY, name: DESIGNATION_NAMES.ASSISTANT_GENERAL_SECRETARY },
        campus: campus("GK"),
      }),
    ).toBe("Asst General Secretary GK");
  });

  it("combines Sister and Welfare into one designation", () => {
    expect(designationsForPosition("SISTERS_WELFARE_CORD")).toEqual([DESIGNATION.SISTER_WELFARE_CORD]);
    expect(
      displayUserTag({
        tag: { key: DESIGNATION.SISTER_WELFARE_CORD, name: DESIGNATION_NAMES.SISTER_WELFARE_CORD },
        campus: campus("BOSSO"),
      }),
    ).toBe("Sister & Welfare Cord BOSSO");
  });

  it("renders unit-specific cords and unit exco labels", () => {
    expect(
      displayUserTag({
        tag: { key: DESIGNATION.UNIT_HEAD, name: DESIGNATION_NAMES.UNIT_HEAD },
        campus: campus("GK"),
        unit: { name: "Prayer", headDesignation: "Prayer Cord" },
      }),
    ).toBe("Prayer Cord GK");
    expect(
      displayUserTag({
        tag: { key: DESIGNATION.UNIT_HEAD, name: DESIGNATION_NAMES.UNIT_HEAD },
        campus: campus("BOSSO"),
        unit: { name: "Choir", headDesignation: "Music Director" },
      }),
    ).toBe("Music Director BOSSO");
    expect(
      displayUserTag({
        tag: { key: DESIGNATION.UNIT_EXECUTIVE, name: DESIGNATION_NAMES.UNIT_EXECUTIVE },
        campus: campus("GK"),
        unit: { name: "Technical", headDesignation: "Technical Cord" },
      }),
    ).toBe("Technical Unit Exco GK");
  });

  it("renders forum-name Family LC and Family Exco labels", () => {
    expect(
      displayUserTag({
        tag: { key: DESIGNATION.FAMILY_HEAD, name: DESIGNATION_NAMES.FAMILY_HEAD },
        campus: campus("GK"),
        family: { academicLevel: "200", identity: { name: "Parah" } },
      }),
    ).toBe("Parah Family LC GK");
    expect(
      displayUserTag({
        tag: { key: DESIGNATION.FAMILY_EXECUTIVE, name: DESIGNATION_NAMES.FAMILY_EXECUTIVE },
        campus: campus("BOSSO"),
        family: { academicLevel: "300", identity: { name: "Rehoboth" } },
      }),
    ).toBe("Rehoboth Family Exco BOSSO");
  });

  it("keeps FYB Cord on the same 500L Family LC record", () => {
    expect(designationsForFamilyHead("500")).toEqual([DESIGNATION.FAMILY_HEAD, DESIGNATION.FYB_CORD]);
    expect(
      displayUserTag({
        tag: { key: DESIGNATION.FYB_CORD, name: DESIGNATION_NAMES.FYB_CORD },
        campus: campus("GK"),
        family: { academicLevel: "500", identity: { name: "Beacon" } },
      }),
    ).toBe("FYB Cord GK");
  });

  it("does not emit retired generic tags", () => {
    expect(designationsForPosition("PRESIDENT")).not.toContain("CAMPUS_EXCO");
    expect(designationsForUnitHead()).toEqual([DESIGNATION.UNIT_HEAD]);
    const labels = Object.values(DESIGNATION_NAMES);
    expect(labels).not.toContain("Campus Exco");
    expect(labels).not.toContain("Level Cord");
    expect(labels).not.toContain("Forum Head");
    expect(labels).not.toContain("Sisters Cord");
    expect(labels).not.toContain("Welfare Cord");
    expect(MAIN_HOUSE_POSITIONS.map((position) => position.title)).toEqual([
      "President",
      "Vice President",
      "General Secretary",
      "Asst General Secretary",
      "Financial Secretary",
      "Treasurer",
      "Sister & Welfare Cord",
      "Brothers Cord",
    ]);
  });

  it("keeps the Press/Media unit and its approved cord label", () => {
    expect(UNITS.find((unit) => unit.key === "PRESS_MEDIA")).toMatchObject({
      name: "Press/Media",
      headDesignation: "Press/Media Cord",
    });
  });
});
