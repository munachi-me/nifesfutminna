import Link from "next/link";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { BirthdayGreeting } from "@/components/birthdays/BirthdayGreeting";
import { BirthdayMemberCard, BirthdayTodayStrip, BirthdayWeekPanel } from "@/components/birthdays/BirthdayMemberCard";
import { getCurrentActor } from "@/lib/auth/server";
import { getMemberBirthdayView } from "@/modules/birthdays/birthday.service";
import { MONTH_NAMES, formatBirthday, todayInLagos } from "@/modules/birthdays/birthday.rules";

export default async function MemberBirthdaysPage() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const view = await getMemberBirthdayView(actor);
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
            <Link href="/settings" className="btn-secondary">Privacy & birthday</Link>
          </div>
        }
      />

      {view.ownIsToday ? <BirthdayGreeting name={view.ownName?.split(" ")[0] ?? "friend"} year={today.year} /> : null}

      {!view.ownBirthday ? (
        <Notice tone="info">
          Add your birth day and month in <Link href="/settings" className="font-semibold underline">Settings</Link> so the fellowship can celebrate with you and show who shares your birthday.
        </Notice>
      ) : null}

      <BirthdayTodayStrip members={view.today} hrefFor={hrefFor} />

      <BirthdayWeekPanel members={upcoming} hrefFor={hrefFor} viewAllHref="/birthdays" />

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
          <div className="grid grid-cols-2 gap-2.5 p-3 min-[480px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6">
            {view.sharing.map((member) => (
              <BirthdayMemberCard key={`${member.campusKey}:${member.id}`} member={member} href={hrefFor(member)} label="Same day" />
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
          <ul className="divide-y divide-[var(--app-border)]">
            {view.month.map((member) => (
              <li key={`${member.campusKey}:${member.id}`}>
                <Link href={hrefFor(member)} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-[var(--app-surface-muted)]">
                  <span className="w-12 shrink-0 text-[10px] font-bold uppercase tracking-wide text-[var(--app-brand-text)]">{member.birthdayLabel}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-semibold text-[var(--app-text)]">{member.name}{member.id === actor.id ? " (you)" : ""}</span>
                    <span className="block truncate text-[10px] text-[var(--app-text-muted)]">
                      {[member.academicLevel ? `${member.academicLevel}L` : null, member.familyName].filter(Boolean).join(" · ") || "Member"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-4 py-3 text-xs leading-5 text-[var(--app-text-muted)]">
        Birthdays are visible only within your campus community. Members who turn off birthday visibility do not appear in these lists, and no birth year is stored. Contact details and attendance remain private.
      </p>
    </div>
  );
}
