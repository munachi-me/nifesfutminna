import { describe, expect, it } from "vitest";
import { buildProgramCalendar } from "@/modules/programs/program-calendar";
import { reminderKindFor } from "@/modules/programs/program-reminders.service";

const now = new Date("2026-12-06T10:00:00.000Z");

describe("program reminders", () => {
  it("classifies the 24-hour and 2-hour windows", () => {
    expect(reminderKindFor(new Date(now.getTime() + 24 * 60 * 60 * 1000), now)).toBe("24H");
    expect(reminderKindFor(new Date(now.getTime() + 2 * 60 * 60 * 1000), now)).toBe("2H");
    expect(reminderKindFor(new Date(now.getTime() + 30 * 60 * 1000), now)).toBe("2H");
    expect(reminderKindFor(new Date(now.getTime() + 25 * 60 * 60 * 1000), now)).toBeNull();
    expect(reminderKindFor(now, now)).toBeNull();
    expect(reminderKindFor(new Date(now.getTime() - 1), now)).toBeNull();
  });

  it("builds an escaped ICS calendar entry", () => {
    const ics = buildProgramCalendar(
      {
        id: "program-1",
        title: "Leadership, Training; Day 1",
        description: "<p>Bring your Bible</p>",
        startsAt: new Date("2026-12-06T11:00:00.000Z"),
        endsAt: new Date("2026-12-06T13:00:00.000Z"),
        venue: "Main Hall",
      },
      "https://nifesfutminna.com.ng/",
    );
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART:20261206T110000Z");
    expect(ics).toContain("DTEND:20261206T130000Z");
    expect(ics).toContain("SUMMARY:Leadership\\, Training\\; Day 1");
    expect(ics).toContain("DESCRIPTION:Bring your Bible");
    expect(ics).toContain("LOCATION:Main Hall");
    expect(ics).toContain("URL:https://nifesfutminna.com.ng/dashboard/programs");
    expect(ics).toContain("END:VCALENDAR");
  });
});
