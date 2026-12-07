import { describe, expect, it } from "vitest";
import { memberPositions } from "@/modules/members/member-positions";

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
