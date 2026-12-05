import { describe, expect, it } from "vitest";
import { campusCoverage, groupServiceTypes } from "@/modules/services/service-catalog";

const gk = { key: "GK", name: "Gidan Kwano" };
const bosso = { key: "BOSSO", name: "Bosso" };

const rows = [
  { name: "Drama ministration", description: "Drama presentation.", unit: { campus: bosso } },
  { name: "Drama ministration", description: "Drama presentation.", unit: { campus: gk } },
  { name: "Media coverage", description: "Photo and press coverage.", unit: { campus: bosso } },
  { name: "Media coverage", description: "Photo and press coverage.", unit: { campus: gk } },
  { name: "Music ministry", description: "Choir ministration.", unit: { campus: bosso } },
  { name: "Music ministry", description: "Choir ministration.", unit: { campus: gk } },
  { name: "Technical support", description: "Sound and lighting.", unit: { campus: bosso } },
  { name: "Technical support", description: "Sound and lighting.", unit: { campus: gk } },
  { name: "Ushering support", description: "Ushering and protocol.", unit: { campus: bosso } },
  { name: "Ushering support", description: "Ushering and protocol.", unit: { campus: gk } },
];

describe("public service catalogue", () => {
  it("shows each service once even when both campuses provide it", () => {
    const catalog = groupServiceTypes(rows);

    expect(catalog).toHaveLength(5);
    expect(catalog.map((item) => item.name)).toEqual([
      "Drama ministration",
      "Media coverage",
      "Music ministry",
      "Technical support",
      "Ushering support",
    ]);
  });

  it("keeps the campus coverage for each grouped service", () => {
    const catalog = groupServiceTypes(rows);
    const media = catalog.find((item) => item.name === "Media coverage");

    expect(media?.campuses.map((campus) => campus.key)).toEqual(["GK", "BOSSO"]);
    expect(campusCoverage(media!.campuses)).toBe("GK & Bosso");
  });

  it("does not add a campus twice", () => {
    const catalog = groupServiceTypes([
      { name: "Media coverage", description: null, unit: { campus: gk } },
      { name: "Media coverage", description: null, unit: { campus: gk } },
    ]);

    expect(catalog).toHaveLength(1);
    expect(catalog[0]?.campuses).toHaveLength(1);
  });
});
