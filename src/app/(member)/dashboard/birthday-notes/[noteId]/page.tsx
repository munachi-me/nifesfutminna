import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/server";
import { getReceivedBirthdayNote } from "@/modules/birthdays/birthday-note.service";

function noteDate(date: Date): string {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  }).format(date);
}

export default async function BirthdayNoteDetailPage({ params }: { params: Promise<{ noteId: string }> }) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { noteId } = await params;
  const note = await getReceivedBirthdayNote(actor, noteId);
  if (!note) notFound();

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <Link href="/dashboard/birthday-notes" className="text-xs font-semibold text-[var(--app-link)] hover:underline">
        ← All birthday notes
      </Link>

      <article className="app-panel overflow-hidden">
        <div className="border-b border-[var(--app-border)] px-4 py-4 sm:px-5">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--app-brand-text)]">A birthday note for you</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-[var(--app-text)]">
            {note.senderName ?? "Anonymous"}
          </h1>
          <p className="mt-1 text-[11px] text-[var(--app-text-muted)]">
            {noteDate(note.createdAt)} WAT · expires at midnight WAT
          </p>
        </div>
        <div className="px-4 py-5 sm:px-5">
          <p className="whitespace-pre-wrap break-words text-sm leading-7 text-[var(--app-text-secondary)] [overflow-wrap:anywhere]">
            {note.message}
          </p>
        </div>
        <div className="border-t border-[var(--app-border)] bg-[var(--app-surface-muted)] px-4 py-3 text-[11px] leading-5 text-[var(--app-text-muted)] sm:px-5">
          {note.privacy === "ANONYMOUS"
            ? "The sender chose to remain anonymous. Their identity is not shown here."
            : "Only you can read this note. It will disappear after midnight WAT."}
        </div>
      </article>
    </div>
  );
}
