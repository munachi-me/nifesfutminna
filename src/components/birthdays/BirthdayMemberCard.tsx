import Link from "next/link";
import { ProfileImage } from "@/components/media/ProfileImage";
import type { BirthdayMember } from "@/modules/birthdays/birthday.service";

export function BirthdayMemberCard({
  member,
  href,
  label,
  showCampus = false,
}: {
  member: BirthdayMember;
  href?: string | null;
  label?: string | null;
  showCampus?: boolean;
}) {
  const meta = [
    member.academicLevel ? `${member.academicLevel}L` : null,
    member.familyName,
    showCampus ? `${member.campusKey} campus` : null,
  ].filter(Boolean).join(" · ");

  const body = (
    <>
      <span data-profile-image className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[var(--app-surface-muted)] ring-1 ring-[var(--app-border)]">
        <ProfileImage
          name={member.name}
          src={`/api/members/${member.id}/photo`}
          fit="cover"
          position="center 24%"
          sizes="48px"
          className="transition duration-300 group-hover:scale-[1.02]"
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-[12px] font-bold leading-4 text-[var(--app-text)] group-hover:text-[var(--app-link)]">{member.name}</span>
          {label ? (
            <span className="shrink-0 rounded-full bg-[var(--app-brand-soft)] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.06em] text-[var(--app-brand-text)]">
              {label}
            </span>
          ) : null}
        </span>
        <span className="mt-0.5 block truncate text-[10px] leading-3.5 text-[var(--app-text-muted)]">{meta || "Member"}</span>
        <span className="mt-0.5 block text-[10px] font-semibold text-[var(--app-brand-text)]">{member.birthdayLabel}</span>
      </span>
    </>
  );

  const className = "group flex min-w-0 items-center gap-2.5 overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-2.5 shadow-[0_1px_2px_rgba(17,16,22,0.03)] transition duration-200 hover:border-[var(--app-border-strong)] hover:shadow-[0_6px_18px_rgba(17,16,22,0.06)]";

  return href ? (
    <Link href={href} className={className} aria-label={`View ${member.name}'s profile`}>
      {body}
    </Link>
  ) : (
    <article className={className}>{body}</article>
  );
}

const birthdayGrid = "grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 2xl:grid-cols-3";

export function BirthdayTodayStrip({
  members,
  hrefFor,
  showCampus = false,
  title = "Today's birthdays",
}: {
  members: BirthdayMember[];
  hrefFor: (member: BirthdayMember) => string;
  showCampus?: boolean;
  title?: string;
}) {
  if (members.length === 0) return null;
  return (
    <section aria-label={title} className="app-panel overflow-hidden">
      <div className="app-panel-header">
        <div>
          <p className="app-panel-title">{title}</p>
          <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">Celebrate with your brethren today.</p>
        </div>
        <span className="rounded-full bg-[var(--app-brand-soft)] px-2.5 py-1 text-[10px] font-bold text-[var(--app-brand-text)]">{members.length}</span>
      </div>
      <div className={birthdayGrid}>
        {members.map((member) => (
          <BirthdayMemberCard key={`${member.campusKey}:${member.id}`} member={member} href={hrefFor(member)} label="Today" showCampus={showCampus} />
        ))}
      </div>
    </section>
  );
}

export function BirthdayWeekPanel({
  members,
  hrefFor,
  viewAllHref,
  showCampus = false,
}: {
  members: Array<BirthdayMember & { occurrenceLabel: string }>;
  hrefFor: (member: BirthdayMember) => string;
  viewAllHref: string;
  showCampus?: boolean;
}) {
  return (
    <section className="app-panel overflow-hidden" aria-label="Birthdays this week">
      <div className="app-panel-header">
        <div>
          <p className="app-panel-title">Birthdays this week</p>
          <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">Today through Sunday, in your permitted fellowship community.</p>
        </div>
        <Link href={viewAllHref} className="text-[11px] font-semibold text-[var(--app-link)] hover:underline">View all</Link>
      </div>
      {members.length === 0 ? (
        <p className="px-4 py-4 text-xs text-[var(--app-text-muted)]">No more birthdays this week.</p>
      ) : (
        <div className={birthdayGrid}>
          {members.map((member) => (
            <BirthdayMemberCard key={`${member.campusKey}:${member.id}`} member={member} href={hrefFor(member)} label={member.occurrenceLabel} showCampus={showCampus} />
          ))}
        </div>
      )}
    </section>
  );
}
