import { describe, expect, it } from "vitest";
import {
  birthdayCandidatesForDate,
  birthdayCommunityDedupeKey,
  birthdayLabel,
  birthdayMatchesDate,
  birthdayWeekCandidates,
  birthdayWeekDates,
  daysInMonth,
  effectiveBirthdayForYear,
  formatBirthday,
  isValidBirthday,
  nextBirthdayOccurrence,
  parseBirthdayInput,
  todayInLagos,
} from "@/modules/birthdays/birthday.rules";

describe("birthday rules", () => {
  it("accepts real day/month combinations and February 29", () => {
    expect(isValidBirthday(1, 1)).toBe(true);
    expect(isValidBirthday(29, 2)).toBe(true);
    expect(isValidBirthday(31, 1)).toBe(true);
    expect(isValidBirthday(31, 4)).toBe(false);
    expect(isValidBirthday(0, 5)).toBe(false);
    expect(isValidBirthday(1, 13)).toBe(false);
    expect(daysInMonth(2)).toBe(29);
    expect(daysInMonth(4)).toBe(30);
  });

  it("parses both fields together and rejects half-complete input", () => {
    expect(parseBirthdayInput("", "")).toEqual({ ok: true, birthday: null });
    expect(parseBirthdayInput("14", "6")).toEqual({ ok: true, birthday: { day: 14, month: 6 } });
    expect(parseBirthdayInput("", "6")).toEqual({ ok: false, reason: "INVALID_BIRTHDAY" });
    expect(parseBirthdayInput("31", "4")).toEqual({ ok: false, reason: "INVALID_BIRTHDAY" });
  });

  it("uses Africa/Lagos for today's date", () => {
    expect(todayInLagos(new Date("2026-12-05T22:30:00.000Z"))).toEqual({ year: 2026, month: 12, day: 5 });
    expect(todayInLagos(new Date("2026-12-05T23:30:00.000Z"))).toEqual({ year: 2026, month: 12, day: 6 });
  });

  it("builds a Monday-to-Sunday remaining week", () => {
    expect(birthdayWeekDates({ year: 2026, month: 12, day: 7 }).map((date) => date.day)).toEqual([7, 8, 9, 10, 11, 12, 13]);
    expect(birthdayWeekDates({ year: 2026, month: 12, day: 12 }).map((date) => date.day)).toEqual([12, 13]);
    expect(birthdayWeekDates({ year: 2026, month: 12, day: 13 }).map((date) => date.day)).toEqual([13]);
  });

  it("observes February 29 on February 28 in non-leap years", () => {
    expect(effectiveBirthdayForYear({ day: 29, month: 2 }, 2026)).toEqual({ day: 28, month: 2 });
    expect(effectiveBirthdayForYear({ day: 29, month: 2 }, 2028)).toEqual({ day: 29, month: 2 });
    expect(birthdayMatchesDate({ day: 29, month: 2 }, { year: 2026, month: 2, day: 28 })).toBe(true);
    expect(birthdayMatchesDate({ day: 29, month: 2 }, { year: 2028, month: 2, day: 29 })).toBe(true);
    expect(birthdayCandidatesForDate({ year: 2026, month: 2, day: 28 })).toEqual([
      { day: 28, month: 2 },
      { day: 29, month: 2 },
    ]);
    expect(birthdayWeekCandidates({ year: 2026, month: 2, day: 23 })).toContainEqual({ day: 29, month: 2 });
  });

  it("labels today, tomorrow and later weekdays", () => {
    const today = { year: 2026, month: 12, day: 7 };
    expect(birthdayLabel({ day: 7, month: 12 }, today)).toBe("Today");
    expect(birthdayLabel({ day: 8, month: 12 }, today)).toBe("Tomorrow");
    expect(birthdayLabel({ day: 9, month: 12 }, today)).toBe("Wednesday");
    expect(formatBirthday({ day: 9, month: 12 })).toBe("9 December");
  });

  it("rolls the next occurrence into the following year", () => {
    expect(nextBirthdayOccurrence({ day: 1, month: 1 }, { year: 2026, month: 12, day: 20 })).toEqual({
      year: 2027,
      month: 1,
      day: 1,
    });
    expect(nextBirthdayOccurrence({ day: 29, month: 2 }, { year: 2027, month: 3, day: 1 })).toEqual({
      year: 2028,
      month: 2,
      day: 29,
    });
  });

  it("builds stable per-user dedupe keys", () => {
    const date = { year: 2026, month: 12, day: 7 };
    expect(birthdayCommunityDedupeKey("user-1", date)).toBe("birthday:community:user-1:2026-12-7");
  });
});
