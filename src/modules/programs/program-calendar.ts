export interface CalendarProgram {
  id: string;
  title: string;
  description?: string | null;
  startsAt: Date;
  endsAt?: Date | null;
  venue?: string | null;
}

function icsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcs(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

export function buildProgramCalendar(program: CalendarProgram, appUrl: string): string {
  const end = program.endsAt ?? new Date(program.startsAt.getTime() + 2 * 60 * 60 * 1000);
  const description = (program.description ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NIFES FUTMinna//Programs//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `UID:${program.id}@nifesfutminna.com.ng`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(program.startsAt)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${escapeIcs(program.title)}`,
    ...(description ? [`DESCRIPTION:${escapeIcs(description)}`] : []),
    ...(program.venue ? [`LOCATION:${escapeIcs(program.venue)}`] : []),
    `URL:${appUrl.replace(/\/$/, "")}/dashboard/programs`,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
