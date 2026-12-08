import { describe, expect, it } from "vitest";
import {
  checkInAllowed,
  manualMarkAllowed,
  buildCorrection,
  effectiveStatus,
  memberAttendanceWhere,
  MEMBER_VISIBLE_ATTENDANCE_STATUS,
  attendanceErrorMessage,
} from "@/modules/attendance/attendance.rules";
import { parseDateTimeInput } from "@/lib/datetime";

const base = { status: "OPEN" as const, windowStart: new Date("2026-12-04T10:00:00Z"), windowEnd: new Date("2026-12-04T12:00:00Z") };

describe("member attendance visibility", () => {
  it("only exposes PRESENT records to the member who owns them", () => {
    expect(MEMBER_VISIBLE_ATTENDANCE_STATUS).toBe("PRESENT");
    expect(memberAttendanceWhere("member-1")).toEqual({ userId: "member-1", status: "PRESENT" });
  });
});

describe("attendance check-in rules (spec 8.3)", () => {
  it("allows check-in inside an open window", () => {
    expect(checkInAllowed(base, new Date("2026-12-04T11:00:00Z"), false)).toEqual({ allowed: true });
  });
  it("rejects duplicate check-in (test 12)", () => {
    expect(checkInAllowed(base, new Date("2026-12-04T11:00:00Z"), true)).toEqual({ allowed: false, reason: "DUPLICATE_CHECKIN" });
  });
  it("rejects check-in after the session is closed (test 13)", () => {
    expect(checkInAllowed({ ...base, status: "CLOSED" }, new Date("2026-12-04T11:00:00Z"), false))
      .toEqual({ allowed: false, reason: "SESSION_CLOSED" });
  });
  it("rejects check-in outside the window", () => {
    expect(checkInAllowed(base, new Date("2026-12-04T09:00:00Z"), false)).toEqual({ allowed: false, reason: "OUTSIDE_WINDOW" });
    expect(checkInAllowed(base, new Date("2026-12-04T13:00:00Z"), false)).toEqual({ allowed: false, reason: "OUTSIDE_WINDOW" });
  });
  it("treats an open session past its window end as expired", () => {
    expect(effectiveStatus(base, new Date("2026-12-04T13:00:00Z"))).toBe("EXPIRED");
  });
  it("keeps WAT form input inside the matching UTC window", () => {
    const session = {
      status: "OPEN" as const,
      windowStart: parseDateTimeInput("2026-12-04T10:00")!,
      windowEnd: parseDateTimeInput("2026-12-04T12:00")!,
    };
    expect(session.windowStart.toISOString()).toBe("2026-12-04T09:00:00.000Z");
    expect(checkInAllowed(session, new Date("2026-12-04T09:30:00Z"), false)).toEqual({ allowed: true });
  });
  it("allows authorized manual marking outside the self-check-in window", () => {
    expect(manualMarkAllowed({ status: "OPEN" }, false)).toEqual({ allowed: true });
    expect(manualMarkAllowed({ status: "OPEN" }, true)).toEqual({ allowed: false, reason: "DUPLICATE_CHECKIN" });
    expect(manualMarkAllowed({ status: "CLOSED" }, false)).toEqual({ allowed: false, reason: "SESSION_CLOSED" });
    expect(manualMarkAllowed({ status: "OPEN" }, false, false)).toEqual({ allowed: false, reason: "NOT_ELIGIBLE" });
  });
  it("shows actionable copy for window failures", () => {
    expect(attendanceErrorMessage("OUTSIDE_WINDOW")).toContain("during the event window");
    expect(attendanceErrorMessage("OUTPUT_WINDOW")).toContain("during the event window");
    expect(attendanceErrorMessage("INVALID_WINDOW")).toContain("end time");
  });
});

describe("attendance correction rules (spec 8.3)", () => {
  it("preserves before/after values, actor, timestamp and reason (test 14)", () => {
    const now = new Date("2026-12-04T12:30:00Z");
    const r = buildCorrection({ beforeStatus: "PRESENT", afterStatus: "ABSENT", reason: "wrong session marked", actorHasPermission: true }, "officer-1", now);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.audit).toEqual({ beforeStatus: "PRESENT", afterStatus: "ABSENT", reason: "wrong session marked", actorId: "officer-1", timestamp: now });
    }
  });
  it("requires a reason", () => {
    expect(buildCorrection({ beforeStatus: "PRESENT", afterStatus: "ABSENT", reason: "  ", actorHasPermission: true }, "o")).toEqual({ ok: false, reason: "REASON_REQUIRED" });
  });
  it("rejects unauthorized actors", () => {
    expect(buildCorrection({ beforeStatus: "PRESENT", afterStatus: "ABSENT", reason: "x", actorHasPermission: false }, "o")).toEqual({ ok: false, reason: "NO_PERMISSION" });
  });
  it("rejects no-op corrections", () => {
    expect(buildCorrection({ beforeStatus: "PRESENT", afterStatus: "PRESENT", reason: "x", actorHasPermission: true }, "o")).toEqual({ ok: false, reason: "NO_CHANGE" });
  });
  it("rejects unknown correction statuses", () => {
    expect(buildCorrection({ beforeStatus: "PRESENT", afterStatus: "MAYBE", reason: "x", actorHasPermission: true }, "o")).toEqual({ ok: false, reason: "INVALID_STATUS" });
  });
});
