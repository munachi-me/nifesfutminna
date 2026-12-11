export const BIRTHDAY_TIME_ZONE = "Africa/Lagos";

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export interface Birthday {
  day: number;
  month: number;
}

export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/** February allows 29 because no birth year is stored. */
export function daysInMonth(month: number): number {
  if (month === 2) return 29;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

export function isValidBirthday(day: number, month: number): boolean {
  return Number.isInteger(day) && Number.isInteger(month) && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(month);
}

export type BirthdayParseResult =
  | { ok: true; birthday: Birthday | null }
  | { ok: false; reason: "INVALID_BIRTHDAY" };

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(String(value).trim());
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Parses the two registration/profile fields. Both blank means "not supplied";
 * one blank is invalid because a day and month must always travel together.
 */
export function parseBirthdayInput(dayValue: unknown, monthValue: unknown): BirthdayParseResult {
  const day = numberOrNull(dayValue);
  const month = numberOrNull(monthValue);
  if (day === null && month === null) return { ok: true, birthday: null };
  if (day === null || month === null) return { ok: false, reason: "INVALID_BIRTHDAY" };
  if (!isValidBirthday(day, month)) return { ok: false, reason: "INVALID_BIRTHDAY" };
  return { ok: true, birthday: { day, month } };
}

export function datePartsInTimeZone(date: Date, timeZone = BIRTHDAY_TIME_ZONE): CalendarDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: read("year"), month: read("month"), day: read("day") };
}

export function todayInLagos(now = new Date()): CalendarDate {
  return datePartsInTimeZone(now);
}

export function toUtcDate(date: CalendarDate): Date {
  return new Date(Date.UTC(date.year, date.month - 1, date.day));
}

export function fromUtcDate(date: Date): CalendarDate {
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  const next = toUtcDate(date);
  next.setUTCDate(next.getUTCDate() + days);
  return fromUtcDate(next);
}

export function compareDates(a: CalendarDate, b: CalendarDate): number {
  return toUtcDate(a).getTime() - toUtcDate(b).getTime();
}

export function sameDate(a: CalendarDate, b: CalendarDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

/**
 * February 29 birthdays are observed on February 28 in non-leap years. The
 * stored value remains February 29; only the observable date changes.
 */
export function effectiveBirthdayForYear(birthday: Birthday, year: number): Birthday {
  if (birthday.month === 2 && birthday.day === 29 && !isLeapYear(year)) {
    return { day: 28, month: 2 };
  }
  return birthday;
}

export function birthdayMatchesDate(birthday: Birthday, date: CalendarDate): boolean {
  const effective = effectiveBirthdayForYear(birthday, date.year);
  return effective.month === date.month && effective.day === date.day;
}

/**
 * Database candidates for a calendar date. February 28 in a non-leap year also
 * matches stored February 29 birthdays.
 */
export function birthdayCandidatesForDate(date: CalendarDate): Birthday[] {
  if (date.month === 2 && date.day === 28 && !isLeapYear(date.year)) {
    return [
      { day: 28, month: 2 },
      { day: 29, month: 2 },
    ];
  }
  return [{ day: date.day, month: date.month }];
}

/** Monday-to-Sunday week, limited to today and the remaining days. */
export function birthdayWeekDates(today: CalendarDate): CalendarDate[] {
  const weekday = toUtcDate(today).getUTCDay();
  const daysUntilSunday = (7 - weekday) % 7;
  return Array.from({ length: daysUntilSunday + 1 }, (_, index) => addDays(today, index));
}

export function birthdayWeekCandidates(today: CalendarDate): Birthday[] {
  const seen = new Set<string>();
  const candidates: Birthday[] = [];
  for (const date of birthdayWeekDates(today)) {
    for (const candidate of birthdayCandidatesForDate(date)) {
      const key = `${candidate.month}-${candidate.day}`;
      if (seen.has(key)) continue;
      seen.add(key);
      candidates.push(candidate);
    }
  }
  return candidates;
}

export function birthdayOccurrenceInWeek(birthday: Birthday, today: CalendarDate): CalendarDate | null {
  for (const date of birthdayWeekDates(today)) {
    if (birthdayMatchesDate(birthday, date)) return date;
  }
  return null;
}

export function nextBirthdayOccurrence(birthday: Birthday, today: CalendarDate): CalendarDate {
  const thisYear = effectiveBirthdayForYear(birthday, today.year);
  const thisYearDate: CalendarDate = { year: today.year, ...thisYear };
  if (compareDates(thisYearDate, today) >= 0) return thisYearDate;
  const nextYear = effectiveBirthdayForYear(birthday, today.year + 1);
  return { year: today.year + 1, ...nextYear };
}

export function birthdayLabel(birthday: Birthday, today: CalendarDate): string {
  const occurrence = birthdayOccurrenceInWeek(birthday, today);
  if (!occurrence) return formatBirthday(birthday);
  if (sameDate(occurrence, today)) return "Today";
  if (sameDate(occurrence, addDays(today, 1))) return "Tomorrow";
  return WEEKDAY_NAMES[toUtcDate(occurrence).getUTCDay()]!;
}

export function occurrenceLabel(occurrence: CalendarDate, today: CalendarDate): string {
  if (sameDate(occurrence, today)) return "Today";
  if (sameDate(occurrence, addDays(today, 1))) return "Tomorrow";
  return WEEKDAY_NAMES[toUtcDate(occurrence).getUTCDay()]!;
}

export function formatBirthday(birthday: Birthday): string {
  return `${birthday.day} ${MONTH_NAMES[birthday.month - 1]}`;
}

export function formatBirthdayShort(birthday: Birthday): string {
  return `${birthday.day} ${MONTH_NAMES[birthday.month - 1]!.slice(0, 3)}`;
}

export function birthdaySelfDedupeKey(userId: string, date: CalendarDate): string {
  return `birthday:self:${userId}:${date.year}`;
}

export function birthdayCommunityDedupeKey(userId: string, date: CalendarDate): string {
  return `birthday:community:${userId}:${date.year}-${date.month}-${date.day}`;
}

export function birthdayAdminDedupeKey(userId: string, date: CalendarDate): string {
  return `birthday:admin:${userId}:${date.year}-${date.month}-${date.day}`;
}
