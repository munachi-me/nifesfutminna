import { describe, expect, it } from "vitest";
import { CARDINAL_PROGRAMS, FAMILIES, SITE, SOCIALS, UNITS } from "@/content/site";

describe("public website content", () => {
  it("uses the official local email address", () => {
    expect(SITE.email).toBe("nifesfutminna25@gmail.com");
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

  it("uses only the five confirmed official social profiles", () => {
    expect(SOCIALS.map((social) => social.href)).toEqual([
      "https://facebook.com/nifesfutminna",
      "https://instagram.com/nifesfutminna",
      "https://audiomack.com/NIFESFUTMINNA",
      "https://open.spotify.com/show/0bRcfd9N6wG315jKBrO0z",
      "https://youtube.com/@Nifesfutminnaa",
    ]);
    expect(SOCIALS).toHaveLength(5);
  });
});
