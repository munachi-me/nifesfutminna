export const BIRTHDAY_NOTE_MAX_LENGTH = 500;
export const BIRTHDAY_NOTE_RATE_LIMIT = 5;

export type BirthdayNotePrivacyMode = "PUBLIC" | "CELEBRANT_ONLY" | "ANONYMOUS";

const PRIVACY_MODES = new Set<BirthdayNotePrivacyMode>(["PUBLIC", "CELEBRANT_ONLY", "ANONYMOUS"]);

export function parseBirthdayNotePrivacy(value: unknown): BirthdayNotePrivacyMode | null {
  const privacy = String(value ?? "").trim().toUpperCase() as BirthdayNotePrivacyMode;
  return PRIVACY_MODES.has(privacy) ? privacy : null;
}

export type NoteMessageResult =
  | { ok: true; message: string }
  | { ok: false; reason: "MESSAGE_REQUIRED" | "MESSAGE_TOO_LONG" };

/**
 * Notes are stored as plain text and rendered by React as text. This normalises
 * line endings and removes control/bidi characters that could be used to spoof
 * surrounding UI. HTML is deliberately not interpreted.
 */
export function normalizeBirthdayNoteMessage(value: unknown): NoteMessageResult {
  const message = String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
    .trim();
  if (!message) return { ok: false, reason: "MESSAGE_REQUIRED" };
  if ([...message].length > BIRTHDAY_NOTE_MAX_LENGTH) return { ok: false, reason: "MESSAGE_TOO_LONG" };
  return { ok: true, message };
}

/** The celebrant can see a named author unless the note is anonymous. */
export function authorVisibleToCelebrant(
  privacy: BirthdayNotePrivacyMode,
  senderName: string | null | undefined,
): string | null {
  return privacy === "ANONYMOUS" ? null : senderName ?? null;
}

/** Today's Notes only reveal a sender when the author chose public visibility. */
export function authorVisibleInTodayNotes(
  privacy: BirthdayNotePrivacyMode,
  senderName: string | null | undefined,
): string | null {
  return privacy === "PUBLIC" ? senderName ?? null : null;
}

export function todayNoteAuthorLabel(privacy: BirthdayNotePrivacyMode, senderName: string | null | undefined): string {
  if (privacy === "PUBLIC") return senderName ?? "NIFES member";
  if (privacy === "ANONYMOUS") return "Anonymous";
  return "Name hidden";
}

export interface BirthdayNoteNotificationCopy {
  title: string;
  body: string;
}

/** Anonymous notifications never contain the sender's name or note content. */
export function birthdayNoteNotificationCopy(
  privacy: BirthdayNotePrivacyMode,
  senderName: string | null | undefined,
): BirthdayNoteNotificationCopy {
  if (privacy === "ANONYMOUS") {
    return {
      title: "You received an anonymous birthday note",
      body: "Open your Birthday Notes inbox to read it.",
    };
  }
  const firstName = senderName?.trim().split(/\s+/)[0];
  return {
    title: firstName ? `${firstName} sent you a birthday note` : "You received a birthday note",
    body: "Open your Birthday Notes inbox to read it.",
  };
}

export function birthdayNoteNotificationDedupeKey(noteId: string): string {
  return `birthday-note:${noteId}`;
}
