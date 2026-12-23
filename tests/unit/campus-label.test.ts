import { describe, expect, it } from "vitest";
import { campusShortLabel, campusShortName } from "@/lib/campus-label";

describe("campus labels", () => {
  it("uses the approved abbreviations", () => {
    expect(campusShortName("Gidan Kwano")).toBe("GK");
    expect(campusShortName("Gidan Kwano Campus")).toBe("GK");
    expect(campusShortName("GK")).toBe("GK");
    expect(campusShortName("Bosso")).toBe("BOSSO");
    expect(campusShortName("Bosso Campus")).toBe("BOSSO");
    expect(campusShortLabel({ key: "GK", name: "Gidan Kwano" })).toBe("GK");
    expect(campusShortLabel({ key: "BOSSO", name: "Bosso" })).toBe("BOSSO");
  });

  it("does not alter unrelated or missing values", () => {
    expect(campusShortName(null)).toBeNull();
    expect(campusShortName("  ")).toBeNull();
    expect(campusShortName("Minna")).toBe("Minna");
  });
});
