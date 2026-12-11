import { describe, expect, it } from "vitest";
import { isMainHouseExecutive, memberClassifications, memberPositions } from "@/modules/members/member-positions";

describe("member position visibility", () => {
  it("shows Main House positions from active leadership assignments", () => {
    const positions = memberPositions({
      leadershipAssignments: [{ position: { key: "PRESIDENT", title: "President" } }],
    });
    expect(positions).toEqual(["President"]);
  });

  it("uses the configured unit head designation rather than the unit name", () => {
    const positions = memberPositions({
      unitMemberships: [
        { role: "HEAD", status: "ACTIVE", unit: { name: "Choir", headDesignation: "Music Director" } },
      ],
    });
    expect(positions).toEqual(["Music Director"]);
  });

  it("shows the actual official position for a unit executive", () => {
    const positions = memberPositions({
      unitMemberships: [
        {
          role: "EXECUTIVE",
          status: "ACTIVE",
          positionTitle: "Assistant Technical Cord",
          unit: { name: "Technical", headDesignation: "Technical Cord" },
        },
      ],
    });
    expect(positions).toEqual(["Assistant Technical Cord"]);
  });

  it("falls back to a unit executive label when no official position is recorded", () => {
    const positions = memberPositions({
      unitMemberships: [
        { role: "EXECUTIVE", status: "ACTIVE", unit: { name: "Technical", headDesignation: "Technical Cord" } },
      ],
    });
    expect(positions).toEqual(["Technical Unit Exco"]);
  });

  it("gives the 500L Family Head both Family Head and FYB Cord on the same record", () => {
    const positions = memberPositions({
      familyHeadTerms: [
        { family: { academicLevel: "500", identity: { name: "Beacon" } } },
      ],
    });
    expect(positions).toEqual(["Beacon Family LC", "FYB Cord"]);
  });

  it("does not give FYB Cord to a family head below 500L", () => {
    const positions = memberPositions({
      familyHeadTerms: [
        { family: { academicLevel: "400", identity: { name: "Glory" } } },
      ],
    });
    expect(positions).toEqual(["Glory Family LC"]);
  });

  it("uses the official position for family executives", () => {
    const positions = memberPositions({
      familyMemberships: [
        {
          role: "EXECUTIVE",
          status: "ACTIVE",
          positionTitle: "Family Prayer Coordinator",
          family: { academicLevel: "300", identity: { name: "Rehoboth" } },
        },
      ],
    });
    expect(positions).toEqual(["Family Prayer Coordinator"]);
  });

  it("deduplicates repeated designations without duplicating the person", () => {
    const positions = memberPositions({
      leadershipAssignments: [
        { position: { key: "PRESIDENT", title: "President" } },
        { position: { key: "PRESIDENT", title: "President" } },
      ],
    });
    expect(positions).toEqual(["President"]);
  });
});

describe("leadership classification", () => {
  it("classifies a Main House position holder as Main House", () => {
    expect(
      memberClassifications({
        leadershipAssignments: [{ position: { key: "PRESIDENT", title: "President" } }],
      }),
    ).toEqual(["Main House"]);
  });

  it("classifies a unit head as both Main House and Unit Cord", () => {
    expect(
      memberClassifications({
        unitMemberships: [{ role: "HEAD", status: "ACTIVE", unit: { name: "Prayer", headDesignation: "Prayer Cord" } }],
      }),
    ).toEqual(["Main House", "Unit Cord"]);
  });

  it("classifies other unit executives as Unit Excos only", () => {
    expect(
      memberClassifications({
        unitMemberships: [{ role: "EXECUTIVE", status: "ACTIVE", unit: { name: "Press/Media", headDesignation: "Press/Media Cord" } }],
      }),
    ).toEqual(["Unit Exco"]);
  });

  it("classifies family heads as Family LCs", () => {
    expect(
      memberClassifications({
        familyHeadTerms: [{ family: { academicLevel: "300", identity: { name: "Rehoboth" } } }],
      }),
    ).toEqual(["Family LC"]);
  });

  it("classifies the 500L family head as Main House and Family LC", () => {
    expect(
      memberClassifications({
        familyHeadTerms: [{ family: { academicLevel: "500", identity: { name: "Beacon" } } }],
      }),
    ).toEqual(["Main House", "Family LC"]);
  });

  it("classifies other family executives as Family Excos only", () => {
    expect(
      memberClassifications({
        familyMemberships: [
          { role: "EXECUTIVE", status: "ACTIVE", family: { academicLevel: "300", identity: { name: "Rehoboth" } } },
        ],
      }),
    ).toEqual(["Family Exco"]);
  });
});

describe("Main House executive contact visibility", () => {
  it("treats campus leadership positions, unit heads and the 500L family head as executives", () => {
    expect(isMainHouseExecutive({ leadershipAssignments: [{ position: { key: "PRESIDENT" } }] })).toBe(true);
    expect(isMainHouseExecutive({ unitMemberships: [{ role: "HEAD", status: "ACTIVE", unit: {} }] })).toBe(true);
    expect(isMainHouseExecutive({ familyHeadTerms: [{ family: { academicLevel: "500" } }] })).toBe(true);
  });

  it("does not publish phone numbers for ordinary members, unit executives or lower-level family heads", () => {
    expect(isMainHouseExecutive({})).toBe(false);
    expect(isMainHouseExecutive({ unitMemberships: [{ role: "EXECUTIVE", status: "ACTIVE", unit: {} }] })).toBe(false);
    expect(isMainHouseExecutive({ unitMemberships: [{ role: "HEAD", status: "PENDING", unit: {} }] })).toBe(false);
    expect(isMainHouseExecutive({ familyHeadTerms: [{ family: { academicLevel: "400" } }] })).toBe(false);
  });
});
