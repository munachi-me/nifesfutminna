import { describe, expect, it } from "vitest";
import { memberNavigation } from "@/lib/dashboard/navigation";

describe("member portal group navigation", () => {
  it("places birthdays before the member directory", () => {
    const community = memberNavigation().find((group) => group.label === "Community");
    expect(community?.items.map((item) => item.href)).toEqual([
      "/families",
      "/units",
      "/dcg",
      "/dashboard/birthdays",
      "/dashboard/birthday-notes",
      "/directory",
    ]);
  });

  it("uses direct group workspace labels", () => {
    const community = memberNavigation().find((group) => group.label === "Community");
    expect(community?.items.map((item) => item.label)).toEqual([
      "My Forum",
      "My Unit",
      "My DCG",
      "Birthdays",
      "Birthday notes",
      "Member Directory",
    ]);
  });
});
