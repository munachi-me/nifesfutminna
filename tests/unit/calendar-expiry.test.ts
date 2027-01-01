import { afterEach, describe, expect, it, vi } from "vitest";
import {
  lagosDateKey,
  nextLagosMidnight,
  startOfLagosDay,
} from "@/modules/birthdays/calendar-expiry";

const originalTz = process.env.TZ;

afterEach(() => {
  vi.unstubAllEnvs();
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

describe("Nigerian calendar-day expiry", () => {
  it("expires at the next midnight for a daytime instant", () => {
    expect(nextLagosMidnight(new Date("2026-12-28T07:00:00.000Z")).toISOString()).toBe("2026-12-28T23:00:00.000Z");
    expect(nextLagosMidnight(new Date("2026-12-28T17:30:00.000Z")).toISOString()).toBe("2026-12-28T23:00:00.000Z");
  });

  it("treats 23:59 WAT as still inside the current calendar day", () => {
    expect(nextLagosMidnight(new Date("2026-12-28T22:59:59.000Z")).toISOString()).toBe("2026-12-28T23:00:00.000Z");
  });

  it("rolls over exactly at 00:00 WAT", () => {
    expect(nextLagosMidnight(new Date("2026-12-28T23:00:00.000Z")).toISOString()).toBe("2026-12-29T23:00:00.000Z");
  });

  it("handles month, year and leap-day boundaries", () => {
    expect(nextLagosMidnight(new Date("2026-12-31T23:30:00.000Z")).toISOString()).toBe("2027-01-01T23:00:00.000Z");
    expect(nextLagosMidnight(new Date("2027-02-28T22:59:00.000Z")).toISOString()).toBe("2027-02-28T23:00:00.000Z");
    expect(nextLagosMidnight(new Date("2028-02-28T22:59:00.000Z")).toISOString()).toBe("2028-02-28T23:00:00.000Z");
    expect(nextLagosMidnight(new Date("2028-02-29T22:59:00.000Z")).toISOString()).toBe("2028-02-29T23:00:00.000Z");
  });

  it("calculates the start of the Lagos day, not the server day", () => {
    expect(startOfLagosDay(new Date("2026-12-28T00:30:00.000Z")).toISOString()).toBe("2026-12-27T23:00:00.000Z");
    expect(startOfLagosDay(new Date("2026-12-28T22:59:00.000Z")).toISOString()).toBe("2026-12-27T23:00:00.000Z");
    expect(lagosDateKey(new Date("2026-12-28T23:30:00.000Z"))).toBe("2026-12-29");
  });

  it("is independent of the server timezone", () => {
    const instant = new Date("2026-12-28T21:15:00.000Z");
    const baseline = nextLagosMidnight(instant).toISOString();
    for (const zone of ["UTC", "America/New_York", "Asia/Tokyo", "Europe/London"]) {
      vi.stubEnv("TZ", zone);
      expect(nextLagosMidnight(instant).toISOString()).toBe(baseline);
      expect(startOfLagosDay(instant).toISOString()).toBe("2026-12-27T23:00:00.000Z");
    }
  });
});
