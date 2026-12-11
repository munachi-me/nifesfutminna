import { describe, expect, it } from "vitest";
import { memberNavigation } from "@/lib/dashboard/navigation";

describe("member portal group navigation", () => {
  it("places the member's forum, unit and DCG before the directory", () => {
    const community = memberNavigation().find((group) => group.label === "Community");
    expect(community?.items.map((item) => item.href)).toEqual([
      "/families",
      "/units",
      "/dcg",
      "/directory",
      "/birthdays",
    ]);
  });

  it("uses direct group workspace labels", () => {
    const community = memberNavigation().find((group) => group.label === "Community");
    expect(community?.items.map((item) => item.label)).toEqual([
      "My Forum",
      "My Unit",
      "My DCG",
      "Members Directory",
      "Birthdays",
    ]);
  });
});
