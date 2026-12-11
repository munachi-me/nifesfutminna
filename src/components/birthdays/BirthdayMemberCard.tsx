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
      <div data-profile-image className="relative aspect-square w-full overflow-hidden rounded-t-xl bg-[var(--app-surface-muted)]">
        <ProfileImage
          name={member.name}
          src={`/api/members/${member.id}/photo`}
          fit="cover"
          position="center 24%"
          sizes="(min-width: 1280px) 15vw, (min-width: 768px) 22vw, 45vw"
          className="transition duration-300 group-hover:scale-[1.015]"
        />
        {label ? (
          <span className="absolute left-2 top-2 rounded-full bg-[var(--app-brand-solid)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] text-white shadow-sm">
            {label}
          </span>
        ) : null}
      </div>
      <div className="min-w-0 p-2.5">
        <p className="truncate text-[12px] font-bold leading-4 text-[var(--app-text)] group-hover:text-[var(--app-link)]">{member.name}</p>
        <p className="mt-0.5 truncate text-[10px] leading-3.5 text-[var(--app-text-muted)]">{meta || "Member"}</p>
        <p className="mt-1 text-[10px] font-semibold text-[var(--app-brand-text)]">{member.birthdayLabel}</p>
      </div>
    </>
  );

  const className = "group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-[0_1px_2px_rgba(17,16,22,0.04)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(17,16,22,0.08)]";

  return href ? (
    <Link href={href} className={className} aria-label={`View ${member.name}'s profile`}>
      {body}
    </Link>
  ) : (
    <article className={className}>{body}</article>
  );
}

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
      <div className="grid grid-cols-2 gap-2.5 p-3 min-[480px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6">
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
        <div className="grid grid-cols-2 gap-2.5 p-3 min-[480px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6">
          {members.map((member) => (
            <BirthdayMemberCard key={`${member.campusKey}:${member.id}`} member={member} href={hrefFor(member)} label={member.occurrenceLabel} showCampus={showCampus} />
          ))}
        </div>
      )}
    </section>
  );
}
