import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui";
import { getCurrentActor } from "@/lib/auth/server";
import {
  getBirthdayNoteSummary,
  getReceivedBirthdayNotes,
  getTodayBirthdayNotes,
  type BirthdayNoteView,
  type TodayBirthdayNoteView,
} from "@/modules/birthdays/birthday-note.service";

function noteTime(date: Date): string {
  return new Intl.DateTimeFormat("en-NG", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function NoteMessage({ note }: { note: BirthdayNoteView | TodayBirthdayNoteView }) {
  return (
    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--app-text-secondary)] [overflow-wrap:anywhere]">
      {note.message}
    </p>
  );
}

function ReceivedNoteCard({ note }: { note: BirthdayNoteView }) {
  return (
    <article
      data-birthday-note
      data-unread={note.readAt ? "false" : "true"}
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 shadow-[0_1px_2px_rgba(17,16,22,0.03)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--app-text)]">
            {note.senderName ?? "Anonymous"}
            {!note.readAt ? (
              <span className="rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.08em] text-[var(--app-brand-text)]">
                New
              </span>
            ) : null}
          </p>
          <p className="mt-0.5 text-[10px] text-[var(--app-text-muted)]">
            {noteTime(note.createdAt)} WAT · expires at midnight
          </p>
        </div>
        <Link
          href={`/dashboard/birthday-notes/${note.id}`}
          className="text-[11px] font-semibold text-[var(--app-link)] hover:underline"
        >
          Open note
        </Link>
      </div>
      <NoteMessage note={note} />
    </article>
  );
}

function TodayNoteCard({ note }: { note: TodayBirthdayNoteView }) {
  return (
    <article data-birthday-note className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[var(--app-text)]">To {note.recipientName}</p>
          <p className="mt-0.5 text-[10px] text-[var(--app-text-muted)]">
            {note.recipientCampusName || note.recipientCampusKey} campus · {note.authorLabel}
          </p>
        </div>
        <span className="text-[10px] text-[var(--app-text-subtle)]">{noteTime(note.createdAt)} WAT</span>
      </div>
      <NoteMessage note={note} />
    </article>
  );
}

export default async function BirthdayNotesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const params = await searchParams;
  const tab = params.tab === "today" ? "today" : "received";
  const [received, today, summary] = await Promise.all([
    getReceivedBirthdayNotes(actor),
    getTodayBirthdayNotes(actor),
    getBirthdayNoteSummary(actor),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Community"
        title="Birthday notes"
        description="Read the notes sent to you, or celebrate today's members with a public birthday note."
      />

      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Birthday note views">
        <Link
          href="/dashboard/birthday-notes"
          role="tab"
          aria-selected={tab === "received"}
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
            tab === "received"
              ? "border-[var(--app-brand)] bg-[var(--app-brand-soft)] text-[var(--app-brand-text)]"
              : "border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-muted)] hover:border-[var(--app-border-strong)]"
          }`}
        >
          Received
          <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[9px] font-extrabold">{summary.receivedTotal}</span>
          {summary.receivedUnread > 0 ? <span className="h-1.5 w-1.5 rounded-full bg-[var(--app-brand)]" aria-label="Unread notes" /> : null}
        </Link>
        <Link
          href="/dashboard/birthday-notes?tab=today"
          role="tab"
          aria-selected={tab === "today"}
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
            tab === "today"
              ? "border-[var(--app-brand)] bg-[var(--app-brand-soft)] text-[var(--app-brand-text)]"
              : "border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-muted)] hover:border-[var(--app-border-strong)]"
          }`}
        >
          Today&apos;s notes
          <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[9px] font-extrabold">{summary.todayTotal}</span>
        </Link>
      </div>

      {tab === "received" ? (
        <section className="app-panel overflow-hidden" aria-labelledby="received-notes-heading">
          <div className="app-panel-header">
            <div>
              <h2 id="received-notes-heading" className="app-panel-title">Received notes</h2>
              <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">Only you can read notes sent to your inbox.</p>
            </div>
          </div>
          {received.length === 0 ? (
            <EmptyState message="No birthday notes yet. When someone writes to you on your birthday, it will appear here." />
          ) : (
            <div className="grid gap-2.5 p-3">
              {received.map((note) => (
                <ReceivedNoteCard key={note.id} note={note} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="app-panel overflow-hidden" aria-labelledby="today-notes-heading">
          <div className="app-panel-header">
            <div>
              <h2 id="today-notes-heading" className="app-panel-title">Today&apos;s notes</h2>
              <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                Notes shared with today&apos;s celebrants. Hidden and anonymous authors stay private.
              </p>
            </div>
          </div>
          {today.length === 0 ? (
            <EmptyState message="No birthday notes have been shared with today's celebrants yet." />
          ) : (
            <div className="grid gap-2.5 p-3 lg:grid-cols-2">
              {today.map((note) => (
                <TodayNoteCard key={note.id} note={note} />
              ))}
            </div>
          )}
        </section>
      )}

      <p className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-4 py-3 text-xs leading-5 text-[var(--app-text-muted)]">
        Birthday notes expire at 00:00 WAT after the day they are sent. Expired notes and their notifications are removed automatically.
      </p>
    </div>
  );
}
