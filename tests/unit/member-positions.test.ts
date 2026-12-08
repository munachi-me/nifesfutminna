import { describe, expect, it } from "vitest";
import { isMainHouseExecutive, memberPositions } from "@/modules/members/member-positions";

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

  it("shows operational unit executives without turning them into heads", () => {
    const positions = memberPositions({
      unitMemberships: [
        { role: "EXECUTIVE", status: "ACTIVE", unit: { name: "Technical", headDesignation: "Technical Cord" } },
      ],
    });
    expect(positions).toEqual(["Technical Executive"]);
  });

  it("gives the 500L Family Head both Family Head and FYB Cord on the same record", () => {
    const positions = memberPositions({
      familyHeadTerms: [
        { family: { academicLevel: "500", identity: { name: "Beacon" } } },
      ],
    });
    expect(positions).toEqual(["Beacon Family Head", "FYB Cord"]);
  });

  it("does not give FYB Cord to a family head below 500L", () => {
    const positions = memberPositions({
      familyHeadTerms: [
        { family: { academicLevel: "400", identity: { name: "Glory" } } },
      ],
    });
    expect(positions).toEqual(["Glory Family Head"]);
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
