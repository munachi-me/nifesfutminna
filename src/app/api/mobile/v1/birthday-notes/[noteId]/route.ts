import { getReceivedBirthdayNote } from "@/modules/birthdays/birthday-note.service";
import {
  isMobileResponse,
  mapBirthdayNote,
  mobileError,
  mobileJson,
  requireMobileActor,
} from "@/lib/api/mobile";

export async function GET(request: Request, context: { params: Promise<{ noteId: string }> }) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const { noteId } = await context.params;
  const note = await getReceivedBirthdayNote(session.actor, noteId);
  if (!note) return mobileError("NOTE_NOT_FOUND", 404);
  return mobileJson({ note: mapBirthdayNote(note) });
}
