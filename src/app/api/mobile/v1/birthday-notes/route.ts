import {
  getBirthdayNoteSummary,
  getReceivedBirthdayNotes,
  getTodayBirthdayNotes,
  sendBirthdayNote,
} from "@/modules/birthdays/birthday-note.service";
import {
  isMobileResponse,
  mapBirthdayNote,
  mobileError,
  mobileJson,
  requireMobileActor,
} from "@/lib/api/mobile";
import type { MobileBirthdayNotesResponse } from "@nifes/contracts";

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;

  const [received, today, summary] = await Promise.all([
    getReceivedBirthdayNotes(session.actor),
    getTodayBirthdayNotes(session.actor),
    getBirthdayNoteSummary(session.actor),
  ]);
  const response: MobileBirthdayNotesResponse = {
    received: received.map(mapBirthdayNote),
    today: today.map(mapBirthdayNote),
    summary,
  };
  return mobileJson(response);
}

export async function POST(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const body = (await request.json().catch(() => null)) as
    | { recipientId?: string; message?: string; privacy?: string; idempotencyKey?: string }
    | null;
  if (!body?.recipientId) return mobileError("RECIPIENT_REQUIRED", 400);
  const result = await sendBirthdayNote(session.actor, {
    recipientId: body.recipientId,
    message: body.message ?? "",
    privacy: body.privacy ?? "PUBLIC",
    idempotencyKey: body.idempotencyKey,
  });
  if (!result.ok) {
    const status = result.reason === "RATE_LIMITED" ? 429 : result.reason === "FORBIDDEN" ? 403 : 400;
    return mobileError(result.reason, status);
  }
  return mobileJson({ ok: true, noteId: result.noteId, duplicate: result.duplicate }, { status: result.duplicate ? 200 : 201 });
}
