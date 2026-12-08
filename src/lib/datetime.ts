/**
 * The application is operated on West Africa Time (UTC+1, no DST). HTML
 * datetime-local values have no timezone, so they must be interpreted
 * explicitly instead of relying on the server's timezone (UTC on Netlify).
 */
export const APP_TIME_ZONE = "Africa/Lagos";
const APP_UTC_OFFSET = "+01:00";

const DATETIME_LOCAL = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}))?$/;

/** Parses a datetime-local value as West Africa Time. */
export function parseDateTimeInput(value: string | null | undefined): Date | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const match = DATETIME_LOCAL.exec(trimmed);
  if (!match) return null;
  const date = new Date(`${match[1]}T${match[2]}:${match[3] ?? "00"}${APP_UTC_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Formats a Date for a datetime-local input in West Africa Time. */
export function formatDateTimeInput(value: Date | null | undefined): string {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Human-readable WAT timestamp used in attendance and administrative views. */
export function formatDateTimeWAT(value: Date, options: Intl.DateTimeFormatOptions = {}): string {
  return value.toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: APP_TIME_ZONE,
    ...options,
  });
}
