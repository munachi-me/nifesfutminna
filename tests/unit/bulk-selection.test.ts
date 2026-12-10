import { describe, expect, it } from "vitest";
import { groupCampusRecordValues } from "@/lib/bulk-selection";

describe("groupCampusRecordValues", () => {
  it("groups records by their owning campus", () => {
    const grouped = groupCampusRecordValues(["GK:a", "BOSSO:b", "gk:c"]);
    expect([...grouped.entries()]).toEqual([
      ["GK", ["a", "c"]],
      ["BOSSO", ["b"]],
    ]);
  });

  it("drops malformed values and duplicate records", () => {
    const grouped = groupCampusRecordValues(["", "GK", ":missing", "unknown:a", "GK:a", "GK:a"]);
    expect([...grouped.entries()]).toEqual([["GK", ["a"]]]);
  });

  it("preserves record ids that contain a colon", () => {
    const grouped = groupCampusRecordValues(["GK:record:part"]);
    expect(grouped.get("GK")).toEqual(["record:part"]);
  });
});
