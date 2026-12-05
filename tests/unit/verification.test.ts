import { describe, expect, it } from "vitest";
import { decideCase, resubmitCase, appealCase } from "@/modules/verification/verification.rules";
import { zonalRoleConflict, canSelfReassignFamily, canTransitionApplication } from "@/modules/membership/membership.rules";

describe("verification decisions (spec 6.4-6.5, test 18)", () => {
  const pending = { status: "PENDING" as const, resubmissionCount: 0, flaggedForReview: false };
  it("approves a pending case", () => {
    expect(decideCase(pending, "APPROVED")).toEqual({ ok: true, status: "APPROVED", reason: undefined });
  });
  it("requires a reason on rejection", () => {
    expect(decideCase(pending, "REJECTED")).toEqual({ ok: false, reason: "REASON_REQUIRED_ON_REJECT" });
    expect(decideCase(pending, "REJECTED", "not a current student").ok).toBe(true);
  });
  it("cannot re-decide a decided case", () => {
    expect(decideCase({ ...pending, status: "APPROVED" }, "REJECTED", "x")).toEqual({ ok: false, reason: "NOT_PENDING" });
  });
  it("rejected student can resubmit; 3rd resubmission is flagged", () => {
    const r1 = resubmitCase({ ...pending, status: "REJECTED", resubmissionCount: 0 });
    expect(r1.ok).toBe(true);
    expect(r1.flagged).toBe(false);
    const r3 = resubmitCase({ ...pending, status: "REJECTED", resubmissionCount: 2 });
    expect(r3.flagged).toBe(true);
  });
  it("pending cases cannot be resubmitted or appealed", () => {
    expect(resubmitCase(pending).ok).toBe(false);
    expect(appealCase(pending).ok).toBe(false);
  });
  it("rejected case can be appealed (test 18)", () => {
    expect(appealCase({ ...pending, status: "REJECTED" }).ok).toBe(true);
  });
});

describe("membership rules (spec 5.2-5.5, 3.7, tests 16-17)", () => {
  it("applications transition only from pending", () => {
    expect(canTransitionApplication("PENDING", "APPROVED")).toBe(true);
    expect(canTransitionApplication("APPROVED", "REJECTED")).toBe(false);
    expect(canTransitionApplication("WITHDRAWN", "APPROVED")).toBe(false);
  });
  it("zonal executives cannot hold campus main or unit executive roles", () => {
    expect(zonalRoleConflict(["UNIT_EXEC"])).toBe(true);
    expect(zonalRoleConflict(["CAMPUS_MAIN_EXEC"])).toBe(true);
    expect(zonalRoleConflict(["ORDINARY_MEMBER"])).toBe(false);
  });
  it("family reassignment is never self-service", () => {
    expect(canSelfReassignFamily()).toBe(false);
  });
});
