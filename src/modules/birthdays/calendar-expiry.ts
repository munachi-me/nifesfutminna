import { addDays, BIRTHDAY_TIME_ZONE, datePartsInTimeZone, toUtcDate, type CalendarDate } from "./birthday.rules";

const SECOND_MS = 1_000;

/**
 * Offset of a time zone at a particular instant, in milliseconds. The offset is
 * derived from Intl rather than the server's local timezone, so a deployment in
 * any region calculates the same Nigerian expiry.
 */
function timeZoneOffsetMs(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(at);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const wallClockAsUtc = Date.UTC(
    read("year"),
    read("month") - 1,
    read("day"),
    read("hour"),
    read("minute"),
    read("second"),
  );
  return wallClockAsUtc - Math.floor(at.getTime() / SECOND_MS) * SECOND_MS;
}

/** Converts a wall-clock time in a time zone to the corresponding UTC instant. */
function zonedDateTimeToUtc(date: CalendarDate, timeZone: string): Date {
  const wallClockAsUtc = toUtcDate(date).getTime();
  let instant = wallClockAsUtc;
  // Two passes settle zones whose offset changes around the target date.
  for (let pass = 0; pass < 2; pass += 1) {
    instant = wallClockAsUtc - timeZoneOffsetMs(new Date(instant), timeZone);
  }
  return new Date(instant);
}

/** Midnight at the beginning of the supplied Nigerian calendar date. */
export function startOfLagosDay(at: Date): Date {
  return zonedDateTimeToUtc(datePartsInTimeZone(at, BIRTHDAY_TIME_ZONE), BIRTHDAY_TIME_ZONE);
}

/**
 * The next Nigerian midnight after the supplied instant. Items created at any
 * time on 28 December expire at 29 December 00:00 WAT, including 23:59.
 */
export function nextLagosMidnight(at: Date): Date {
  return zonedDateTimeToUtc(addDays(datePartsInTimeZone(at, BIRTHDAY_TIME_ZONE), 1), BIRTHDAY_TIME_ZONE);
}

/** Stable Lagos calendar key used for date-scoped rate limits and labels. */
export function lagosDateKey(at: Date): string {
  const date = datePartsInTimeZone(at, BIRTHDAY_TIME_ZONE);
  return `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}
