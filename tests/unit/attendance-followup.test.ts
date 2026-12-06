import { describe, expect, it } from "vitest";
import { consecutiveAbsences } from "@/modules/attendance/attendance-followup.service";

describe("attendance follow-up", () => {
  const sessions = ["s3", "s2", "s1"];

  it("counts absences until the most recent attendance", () => {
    expect(consecutiveAbsences(sessions, new Set(["s2"]))).toBe(1);
    expect(consecutiveAbsences(sessions, new Set(["s1"]))).toBe(2);
    expect(consecutiveAbsences(sessions, new Set(["s3"]))).toBe(0);
  });

  it("counts every recent session when the member never attended", () => {
    expect(consecutiveAbsences(sessions, new Set())).toBe(3);
    expect(consecutiveAbsences([], new Set())).toBe(0);
  });
});
