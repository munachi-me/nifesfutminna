import { describe, expect, it } from "vitest";
import {
  CARDINAL_PROGRAMS,
  CORE_VALUES,
  DOCTRINE,
  FAMILIES,
  MISSION,
  SOCIALS,
  UNITS,
  VISION,
} from "@/content/site";

describe("public website content", () => {
  it("contains all ten national core values", () => {
    expect(CORE_VALUES).toHaveLength(10);
    expect(CORE_VALUES.map((value) => value.title)).toEqual(
      expect.arrayContaining([
        "Evangelical Heritage",
        "Biblical Discipleship",
        "Leadership Development",
        "Integrity and Accountability",
        "Students' Initiatives",
        "Interdenominational and Nondenominational",
        "Missions",
        "Academic and Vocational Excellence",
        "Promotion of Reading Culture",
        "Promoting Christian Maturity Through Small Groups",
      ]),
    );
  });

  it("contains the national vision and mission", () => {
    expect(VISION).toMatch(/Christ-like students/i);
    expect(MISSION).toMatch(/evangelism and discipleship training/i);
  });

  it("contains the doctrinal statement without duplication", () => {
    expect(DOCTRINE).toHaveLength(11);
    expect(new Set(DOCTRINE).size).toBe(DOCTRINE.length);
  });

  it("contains the 13 local Cardinal Programs without duplicates", () => {
    expect(CARDINAL_PROGRAMS).toHaveLength(13);
    expect(new Set(CARDINAL_PROGRAMS.map((program) => program.title)).size).toBe(13);
    expect(CARDINAL_PROGRAMS.map((program) => program.title)).toContain("Project 10:10 (LIFE Outreach)");
  });

  it("contains the nine units and the Choir alias", () => {
    expect(UNITS).toHaveLength(9);
    expect(UNITS.find((unit) => unit.name.startsWith("Choir"))?.body).toMatch(/Lord's Habitation/);
    expect(UNITS.find((unit) => unit.name === "Choir (The Lord's Habitation)")?.designation).toBe("Music Director");
  });

  it("contains the five cohort families and the FYB rule", () => {
    expect(FAMILIES).toHaveLength(5);
    expect(FAMILIES.find((family) => family.level === "500L")?.name).toBe("Beacon");
    expect(FAMILIES.find((family) => family.level === "500L")?.note).toMatch(/FYB Cord/);
  });

  it("links only to the official social profiles", () => {
    expect(SOCIALS).toHaveLength(4);
    for (const social of SOCIALS) {
      expect(social.href).toMatch(/^https:\/\//);
      expect(social.href).toContain("nifesfutminna");
    }
  });
});
