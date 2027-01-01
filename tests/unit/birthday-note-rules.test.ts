import { describe, expect, it } from "vitest";
import {
  BIRTHDAY_NOTE_MAX_LENGTH,
  authorVisibleInTodayNotes,
  authorVisibleToCelebrant,
  birthdayNoteNotificationCopy,
  birthdayNoteNotificationDedupeKey,
  normalizeBirthdayNoteMessage,
  parseBirthdayNotePrivacy,
  todayNoteAuthorLabel,
} from "@/modules/birthdays/birthday-note.rules";

describe("birthday note rules", () => {
  it("normalizes line endings and strips control/bidi characters", () => {
    expect(normalizeBirthdayNoteMessage("  Happy\r\nbirthday\u202e!  ")).toEqual({
      ok: true,
      message: "Happy\nbirthday!",
    });
    expect(normalizeBirthdayNoteMessage("   \n  ")).toEqual({ ok: false, reason: "MESSAGE_REQUIRED" });
  });

  it("enforces the 500-character limit by code point", () => {
    expect(normalizeBirthdayNoteMessage("🎉".repeat(BIRTHDAY_NOTE_MAX_LENGTH)).ok).toBe(true);
    expect(normalizeBirthdayNoteMessage("🎉".repeat(BIRTHDAY_NOTE_MAX_LENGTH + 1))).toEqual({
      ok: false,
      reason: "MESSAGE_TOO_LONG",
    });
  });

  it("accepts only the three privacy modes", () => {
    expect(parseBirthdayNotePrivacy("public")).toBe("PUBLIC");
    expect(parseBirthdayNotePrivacy("CELEBRANT_ONLY")).toBe("CELEBRANT_ONLY");
    expect(parseBirthdayNotePrivacy("anonymous")).toBe("ANONYMOUS");
    expect(parseBirthdayNotePrivacy("friends")).toBeNull();
  });

  it("reveals the author only where the chosen privacy allows it", () => {
    expect(authorVisibleToCelebrant("PUBLIC", "Ada")).toBe("Ada");
    expect(authorVisibleToCelebrant("CELEBRANT_ONLY", "Ada")).toBe("Ada");
    expect(authorVisibleToCelebrant("ANONYMOUS", "Ada")).toBeNull();
    expect(authorVisibleInTodayNotes("PUBLIC", "Ada")).toBe("Ada");
    expect(authorVisibleInTodayNotes("CELEBRANT_ONLY", "Ada")).toBeNull();
    expect(authorVisibleInTodayNotes("ANONYMOUS", "Ada")).toBeNull();
    expect(todayNoteAuthorLabel("CELEBRANT_ONLY", "Ada")).toBe("Name hidden");
    expect(todayNoteAuthorLabel("ANONYMOUS", "Ada")).toBe("Anonymous");
  });

  it("never puts an anonymous sender's name in notification copy", () => {
    const anonymous = birthdayNoteNotificationCopy("ANONYMOUS", "Ada");
    expect(anonymous.title).not.toContain("Ada");
    expect(anonymous.body).not.toContain("Ada");
    expect(anonymous.title).toBe("You received an anonymous birthday note");
    expect(birthdayNoteNotificationCopy("CELEBRANT_ONLY", "Ada Lovelace").title).toBe("Ada sent you a birthday note");
    expect(birthdayNoteNotificationDedupeKey("note-1")).toBe("birthday-note:note-1");
  });
});
