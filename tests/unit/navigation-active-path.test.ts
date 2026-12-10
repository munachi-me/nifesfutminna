import { describe, expect, it } from "vitest";
import { canonicalNavPath, getActiveHref, matchesNavHref, normalizePathname } from "@/lib/navigation/active-path";

describe("navigation active-state matching", () => {
  it("keeps Overview active only on the exact overview route", () => {
    expect(matchesNavHref("/admin", "/admin")).toBe(true);
    expect(matchesNavHref("/admin/members", "/admin")).toBe(false);
    expect(matchesNavHref("/super-admin/members", "/super-admin")).toBe(false);
    expect(matchesNavHref("/dashboard/programs", "/dashboard")).toBe(false);
  });

  it("matches nested routes on a route boundary", () => {
    expect(matchesNavHref("/admin/members/abc", "/admin/members")).toBe(true);
    expect(matchesNavHref("/admin/membership", "/admin/members")).toBe(false);
    expect(matchesNavHref("/directory/user-1", "/directory")).toBe(true);
  });

  it("ignores query strings, hashes and trailing slashes", () => {
    expect(normalizePathname("/admin/members/?q=ada#top")).toBe("/admin/members");
    expect(matchesNavHref("/admin/members/?q=ada", "/admin/members")).toBe(true);
    expect(matchesNavHref("/admin/", "/admin")).toBe(true);
  });

  it("selects only the most specific item when routes overlap", () => {
    const hrefs = ["/admin", "/admin/system", "/admin/system/email", "/admin/members"];
    expect(getActiveHref("/admin/system/email", hrefs)).toBe("/admin/system/email");
    expect(getActiveHref("/admin/system", hrefs)).toBe("/admin/system");
    expect(getActiveHref("/admin/members", hrefs)).toBe("/admin/members");
  });

  it("keeps campus workspace routes on the campus navigation item", () => {
    expect(canonicalNavPath("/admin/campus/gk/units")).toBe("/admin/campus/gk/units");
    expect(canonicalNavPath("/admin/campus/bosso/members/abc")).toBe("/admin/campus/bosso/members/abc");
    expect(canonicalNavPath("/super-admin/campuses/gk/attendance")).toBe("/super-admin/campuses/gk/attendance");
    expect(canonicalNavPath("/admin/members")).toBe("/admin/members");
    expect(canonicalNavPath("/admin/campus/gk")).toBe("/admin/campus/gk");

    const hrefs = ["/admin", "/admin/campus/gk", "/admin/campus/bosso", "/admin/members"];
    expect(getActiveHref("/admin/campus/gk", hrefs)).toBe("/admin/campus/gk");
    expect(getActiveHref("/admin/campus/gk/units", hrefs)).toBe("/admin/campus/gk");
    expect(getActiveHref("/admin/campus/bosso", hrefs)).toBe("/admin/campus/bosso");
    expect(getActiveHref("/admin", hrefs)).toBe("/admin");
  });

  it("does not confuse /admin/members with /admin", () => {
    const hrefs = ["/admin", "/admin/members"];
    expect(getActiveHref("/admin/members", hrefs)).toBe("/admin/members");
    expect(getActiveHref("/admin/members/abc", hrefs)).toBe("/admin/members");
    expect(getActiveHref("/admin", hrefs)).toBe("/admin");
  });
});
