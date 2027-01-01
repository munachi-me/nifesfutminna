import Link from "next/link";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { BirthdayGreeting } from "@/components/birthdays/BirthdayGreeting";
import { MemberBirthdayCard, MemberBirthdayTodayStrip, MemberBirthdayWeekPanel } from "@/components/birthdays/MemberBirthdayCard";
import { getCurrentActor } from "@/lib/auth/server";
import { getMemberBirthdayView } from "@/modules/birthdays/birthday.service";
import { getOwnBirthdayCelebration } from "@/modules/birthdays/birthday-celebration.service";
import { getBirthdayNoteSummary } from "@/modules/birthdays/birthday-note.service";
import { MONTH_NAMES, formatBirthday, todayInLagos } from "@/modules/birthdays/birthday.rules";

export default async function MemberBirthdaysPage() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const view = await getMemberBirthdayView(actor);
  const [celebration, noteSummary] = await Promise.all([
    view.ownIsToday ? getOwnBirthdayCelebration(actor) : Promise.resolve(null),
    getBirthdayNoteSummary(actor),
  ]);
  const today = todayInLagos();
  const monthName = MONTH_NAMES[today.month - 1]!;
  const upcoming = view.week.filter((member) => member.occurrenceLabel !== "Today");
  const hrefFor = (member: { id: string }) => (member.id === actor.id ? "/profile" : `/directory/${member.id}`);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Community"
        title="Birthdays"
        description={`Celebrations in your ${view.scopeLabel.toLowerCase()} fellowship community.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">
              {view.ownBirthday ? formatBirthday(view.ownBirthday) : "Birthday not set"}
            </span>
            <Link href="/dashboard/birthday-notes" className="btn-secondary">
              Birthday notes
              {noteSummary.receivedUnread > 0 ? (
                <span className="ml-1.5 rounded-full bg-[var(--app-brand)] px-1.5 py-0.5 text-[9px] font-extrabold text-white">{noteSummary.receivedUnread}</span>
              ) : null}
            </Link>
            <Link href="/settings" className="btn-secondary">Privacy & birthday</Link>
          </div>
        }
      />

      {celebration ? (
        <BirthdayGreeting celebration={celebration} />
      ) : null}

      {!view.ownBirthday ? (
        <Notice tone="info">
          Add your birth day and month in <Link href="/settings" className="font-semibold underline">Settings</Link> so the fellowship can celebrate with you and show who shares your birthday.
        </Notice>
      ) : null}

      <MemberBirthdayTodayStrip members={view.today} hrefFor={hrefFor} currentUserId={actor.id} />

      <MemberBirthdayWeekPanel members={upcoming} hrefFor={hrefFor} viewAllHref="/dashboard/birthdays" />

      <section className="app-panel overflow-hidden" aria-labelledby="sharing-birthday-heading">
        <div className="app-panel-header">
          <div>
            <h2 id="sharing-birthday-heading" className="app-panel-title">Who shares my birthday?</h2>
            <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
              {view.ownBirthday ? `Members born on ${formatBirthday(view.ownBirthday)} in ${view.scopeLabel}.` : "Set your birthday to find members who share it."}
            </p>
          </div>
        </div>
        {!view.ownBirthday ? (
          <p className="px-4 py-4 text-xs text-[var(--app-text-muted)]">Your birthday is not set yet.</p>
        ) : view.sharing.length === 0 ? (
          <p className="px-4 py-4 text-xs text-[var(--app-text-muted)]">No other visible member shares your birthday in this community yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 p-3 sm:grid-cols-4 lg:grid-cols-6">
            {view.sharing.map((member) => (
              <MemberBirthdayCard key={`${member.campusKey}:${member.id}`} member={member} href={hrefFor(member)} label="Same day" />
            ))}
          </div>
        )}
      </section>

      <section className="app-panel overflow-hidden" aria-labelledby="month-birthdays-heading">
        <div className="app-panel-header">
          <div>
            <h2 id="month-birthdays-heading" className="app-panel-title">Birthdays in {monthName}</h2>
            <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">Visible members in your campus community.</p>
          </div>
          <span className="text-[10px] font-semibold text-[var(--app-text-subtle)]">{view.month.length}</span>
        </div>
        {view.month.length === 0 ? (
          <EmptyState message={`No visible birthdays in ${monthName} yet.`} />
        ) : (
          <div className="grid grid-cols-2 gap-2.5 p-3 sm:grid-cols-4 lg:grid-cols-5">
            {view.month.map((member) => (
              <MemberBirthdayCard
                key={`${member.campusKey}:${member.id}`}
                member={member}
                href={hrefFor(member)}
                label={member.id === actor.id ? "You" : "This month"}
              />
            ))}
          </div>
        )}
      </section>

      <section className="app-panel overflow-hidden" aria-labelledby="birthday-notes-heading">
        <div className="app-panel-header">
          <div>
            <h2 id="birthday-notes-heading" className="app-panel-title">Birthday notes</h2>
            <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
              Notes sent to you and notes shared with today&apos;s celebrants. They expire at midnight WAT.
            </p>
          </div>
          <Link href="/dashboard/birthday-notes" className="text-[11px] font-semibold text-[var(--app-link)] hover:underline">Open notes</Link>
        </div>
        <div className="grid gap-2 p-3 sm:grid-cols-2">
          <Link href="/dashboard/birthday-notes" className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2.5 transition hover:border-[var(--app-border-strong)]">
            <span className="block text-xs font-semibold text-[var(--app-text)]">Received notes</span>
            <span className="mt-0.5 block text-[11px] text-[var(--app-text-muted)]">
              {noteSummary.receivedTotal === 0 ? "No notes yet today." : `${noteSummary.receivedTotal} received · ${noteSummary.receivedUnread} unread`}
            </span>
          </Link>
          <Link href="/dashboard/birthday-notes?tab=today" className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2.5 transition hover:border-[var(--app-border-strong)]">
            <span className="block text-xs font-semibold text-[var(--app-text)]">Today&apos;s notes</span>
            <span className="mt-0.5 block text-[11px] text-[var(--app-text-muted)]">
              {noteSummary.todayTotal === 0 ? "No notes shared yet today." : `${noteSummary.todayTotal} shared with today's celebrants`}
            </span>
          </Link>
        </div>
      </section>

      <p className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-4 py-3 text-xs leading-5 text-[var(--app-text-muted)]">
        Birthdays are visible only within your campus community. Members who turn off birthday visibility do not appear in these lists, and no birth year is stored. Contact details and attendance remain private.
      </p>
    </div>
  );
}
