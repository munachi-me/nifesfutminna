import { describe, expect, it } from "vitest";
import { filterHref } from "@/lib/filters";

describe("filter URLs", () => {
  it("preserves unrelated filters while changing one value", () => {
    expect(filterHref("/directory", { q: "ada", campus: "gk", page: "2" }, { page: "3" })).toBe(
      "/directory?q=ada&campus=gk&page=3",
    );
  });

  it("removes a filter when the override is undefined", () => {
    expect(filterHref("/directory", { q: "ada", campus: "gk" }, { q: undefined })).toBe(
      "/directory?campus=gk",
    );
  });

  it("returns the base path when every filter is empty", () => {
    expect(filterHref("/directory", { q: "", campus: undefined })).toBe("/directory");
  });
});
