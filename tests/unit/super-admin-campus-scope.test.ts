import { describe, expect, it } from "vitest";
import { campusRelationWhere } from "@/lib/super-admin/campus-scope";

describe("super admin campus scope", () => {
  it("does not filter global records for All Campuses", () => {
    expect(campusRelationWhere(null)).toEqual({});
  });

  it("scopes global relation records through campus, unit, forum and DCG ownership", () => {
    expect(campusRelationWhere("GK")).toEqual({
      OR: [
        { campus: { key: "GK" } },
        { unit: { campus: { key: "GK" } } },
        { family: { campus: { key: "GK" } } },
        { dcgGroup: { campus: { key: "GK" } } },
      ],
    });
  });
});
