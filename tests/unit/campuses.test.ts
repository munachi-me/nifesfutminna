import { describe, expect, it } from "vitest";
import { campusRank, compareCampuses } from "@/lib/campuses";

describe("campus ordering", () => {
  it("ranks GK before Bosso", () => {
    expect(campusRank("GK")).toBeLessThan(campusRank("BOSSO"));
    expect(campusRank("bosso")).toBeGreaterThan(campusRank("gk"));
  });

  it("sorts campus records in canonical order", () => {
    const sorted = [{ key: "BOSSO", name: "Bosso" }, { key: "GK", name: "Gidan Kwano" }].sort(compareCampuses);
    expect(sorted.map((campus) => campus.key)).toEqual(["GK", "BOSSO"]);
  });
});
