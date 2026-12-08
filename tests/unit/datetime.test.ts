import { describe, expect, it } from "vitest";
import { formatDateTimeInput, formatDateTimeWAT, parseDateTimeInput } from "@/lib/datetime";

describe("West Africa Time datetime helpers", () => {
  it("reads datetime-local values as WAT, not UTC", () => {
    const parsed = parseDateTimeInput("2026-12-05T09:00");
    expect(parsed?.toISOString()).toBe("2026-12-05T08:00:00.000Z");
  });

  it("round-trips form values without shifting the displayed time", () => {
    const parsed = parseDateTimeInput("2026-12-05T09:30");
    expect(parsed).not.toBeNull();
    expect(formatDateTimeInput(parsed!)).toBe("2026-12-05T09:30");
  });

  it("formats stored instants in WAT for display", () => {
    expect(formatDateTimeWAT(new Date("2026-12-05T08:00:00.000Z"))).toContain("09:00");
  });

  it("rejects empty and malformed input", () => {
    expect(parseDateTimeInput("")).toBeNull();
    expect(parseDateTimeInput("not-a-date")).toBeNull();
  });
});
