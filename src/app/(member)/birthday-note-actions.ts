"use server";

import { revalidatePath } from "next/cache";
import { getCurrentActor, getMemberPortalAccess } from "@/lib/auth/server";
import { sendBirthdayNote, type SendBirthdayNoteResult } from "@/modules/birthdays/birthday-note.service";

export async function sendBirthdayNoteAction(input: {
  recipientId: string;
  message: string;
  privacy: string;
  idempotencyKey?: string;
}): Promise<SendBirthdayNoteResult> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, reason: "UNAUTHENTICATED" };
  const access = await getMemberPortalAccess(actor.id);
  if (!access?.emailVerified || !access.onboardingCompletedAt) return { ok: false, reason: "FORBIDDEN" };

  const result = await sendBirthdayNote(actor, input);
  if (result.ok) {
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/birthdays");
    revalidatePath("/dashboard/birthday-notes");
    revalidatePath(`/dashboard/birthday-notes/${result.noteId}`);
  }
  return result;
}
