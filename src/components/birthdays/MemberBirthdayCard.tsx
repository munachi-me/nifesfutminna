import Link from "next/link";
import { MemberProfileCard } from "@/components/profiles/MemberProfileCard";
import type { BirthdayMember } from "@/modules/birthdays/birthday.service";

function memberCard(member: BirthdayMember) {
  return {
    id: member.id,
    name: member.name,
    photoUrl: `/api/members/${member.id}/photo`,
    family: member.familyName,
    unit: member.unitNames.join(", ") || null,
    campus: member.campusKey,
    birthdayLabel: member.birthdayLabel,
  };
}

export function MemberBirthdayCard({
  member,
  href,
  label,
  noteRecipient,
}: {
  member: BirthdayMember;
  href: string;
  label?: string | null;
  noteRecipient?: { id: string; name: string } | null;
}) {
  return (
    <MemberProfileCard
      href={href}
      member={{ ...memberCard(member), birthdayLabel: label ?? member.birthdayLabel }}
      personRowVariant="birthday"
      noteRecipient={noteRecipient}
    />
  );
}

const birthdayGrid = "grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 xl:grid-cols-5";

export function MemberBirthdayTodayStrip({
  members,
  hrefFor,
  currentUserId,
  title = "Today's birthdays",
}: {
  members: BirthdayMember[];
  hrefFor: (member: BirthdayMember) => string;
  currentUserId?: string;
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
      <div className={`${birthdayGrid} p-3`}>
        {members.map((member) => (
          <MemberBirthdayCard
            key={`${member.campusKey}:${member.id}`}
            member={member}
            href={hrefFor(member)}
            label="Today"
            noteRecipient={member.id === currentUserId ? null : { id: member.id, name: member.name }}
          />
        ))}
      </div>
    </section>
  );
}

export function MemberBirthdayWeekPanel({
  members,
  hrefFor,
  viewAllHref,
}: {
  members: Array<BirthdayMember & { occurrenceLabel: string }>;
  hrefFor: (member: BirthdayMember) => string;
  viewAllHref: string;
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
        <div className={`${birthdayGrid} p-3`}>
          {members.map((member) => (
            <MemberBirthdayCard key={`${member.campusKey}:${member.id}`} member={member} href={hrefFor(member)} label={member.occurrenceLabel} />
          ))}
        </div>
      )}
    </section>
  );
}
