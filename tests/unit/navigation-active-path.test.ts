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
    expect(canonicalNavPath("/admin/campuses/gk/units")).toBe("/admin/campuses/gk/units");
    expect(canonicalNavPath("/admin/campuses/bosso/members/abc")).toBe("/admin/campuses/bosso/members/abc");
    expect(canonicalNavPath("/super-admin/campuses/gk/attendance")).toBe("/super-admin/campuses/gk/attendance");
    expect(canonicalNavPath("/admin/members")).toBe("/admin/members");
    expect(canonicalNavPath("/admin/campuses/gk")).toBe("/admin/campuses/gk");

    const hrefs = ["/admin", "/admin/campuses/gk", "/admin/campuses/bosso", "/admin/members"];
    expect(getActiveHref("/admin/campuses/gk", hrefs)).toBe("/admin/campuses/gk");
    expect(getActiveHref("/admin/campuses/gk/units", hrefs)).toBe("/admin/campuses/gk");
    expect(getActiveHref("/admin/campuses/bosso", hrefs)).toBe("/admin/campuses/bosso");
    expect(getActiveHref("/admin", hrefs)).toBe("/admin");
  });

  it("does not confuse /admin/members with /admin", () => {
    const hrefs = ["/admin", "/admin/members"];
    expect(getActiveHref("/admin/members", hrefs)).toBe("/admin/members");
    expect(getActiveHref("/admin/members/abc", hrefs)).toBe("/admin/members");
    expect(getActiveHref("/admin", hrefs)).toBe("/admin");
  });
});
