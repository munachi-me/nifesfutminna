import Link from "next/link";
import { ProfileImage } from "@/components/media/ProfileImage";

export interface DirectoryMemberCardData {
  id: string;
  name: string;
  photoUrl: string | null;
  forum: string | null;
  unit: string | null;
  excoTag: string | null;
  birthdayToday?: boolean;
}

export function DirectoryMemberCard({ member, href }: { member: DirectoryMemberCardData; href: string }) {
  return (
    <article
      data-person-row="directory"
      data-compact="true"
      className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-2.5 shadow-[0_1px_2px_rgba(17,16,22,0.04)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(17,16,22,0.08)]"
    >
      <Link
        href={href}
        aria-label={`View member ${member.name}`}
        className="absolute inset-0 z-20 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)]"
      />
      <div data-profile-image className="relative aspect-square w-full overflow-hidden rounded-lg bg-[var(--app-surface-muted)]">
        <ProfileImage
          name={member.name}
          src={member.photoUrl}
          fit="cover"
          position="center 24%"
          sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 480px) 33vw, 50vw"
          className="transition duration-300 group-hover:scale-[1.015]"
        />
        {member.excoTag ? (
          <span className="absolute left-1.5 top-1.5 max-w-[calc(100%-0.75rem)] truncate rounded-full bg-[var(--app-brand-solid)] px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.05em] text-white shadow-sm" title={member.excoTag}>
            {member.excoTag}
          </span>
        ) : null}
        {member.birthdayToday ? (
          <span className={`absolute ${member.excoTag ? "right-1.5" : "left-1.5"} top-1.5 rounded-full bg-[var(--app-brand-solid)] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.05em] text-white shadow-sm`}>Birthday</span>
        ) : null}
      </div>
      <div className="pointer-events-none relative z-10 mt-2 flex flex-1 flex-col gap-1">
        <h3 className="break-words font-display text-[13px] font-bold leading-4 tracking-[-0.02em] text-[var(--app-text)]">
          {member.name}
        </h3>
        <dl className="space-y-0.5 text-[10px] leading-4">
          <div className="flex min-w-0 gap-1">
            <dt className="shrink-0 font-semibold text-[var(--app-text-subtle)]">Forum:</dt>
            <dd className="truncate text-[var(--app-text-secondary)]" title={member.forum ?? undefined}>{member.forum ?? "—"}</dd>
          </div>
          <div className="flex min-w-0 gap-1">
            <dt className="shrink-0 font-semibold text-[var(--app-text-subtle)]">Unit:</dt>
            <dd className="truncate text-[var(--app-text-secondary)]" title={member.unit ?? undefined}>{member.unit ?? "—"}</dd>
          </div>
        </dl>
      </div>
    </article>
  );
}
