import { describe, expect, it } from "vitest";
import {
  countAttendanceStatuses,
  emptyStatusCounts,
  summarizeAttendance,
} from "@/modules/attendance/attendance-summary";

describe("attendance summaries", () => {
  it("keeps unmarked eligible slots pending and excludes excused from the denominator", () => {
    const summary = summarizeAttendance(12, { PRESENT: 6, ABSENT: 2, EXCUSED: 1 });
    expect(summary).toEqual({
      eligible: 12,
      present: 6,
      absent: 2,
      excused: 1,
      pending: 3,
      percentage: 55,
    });
  });

  it("does not count ineligible members as absent", () => {
    const summary = summarizeAttendance(4, { PRESENT: 3, ABSENT: 1, EXCUSED: 0 });
    expect(summary.absent).toBe(1);
    expect(summary.pending).toBe(0);
    expect(summary.percentage).toBe(75);
  });

  it("returns N/A when there is no eligible attendance slot", () => {
    expect(summarizeAttendance(0, emptyStatusCounts()).percentage).toBeNull();
    expect(summarizeAttendance(2, { PRESENT: 0, ABSENT: 0, EXCUSED: 2 })).toMatchObject({
      eligible: 2,
      pending: 0,
      percentage: null,
    });
  });

  it("counts only known attendance statuses", () => {
    expect(countAttendanceStatuses([
      { status: "PRESENT" },
      { status: "ABSENT" },
      { status: "EXCUSED" },
      { status: "UNKNOWN" },
    ])).toEqual({ PRESENT: 1, ABSENT: 1, EXCUSED: 1 });
  });
});
