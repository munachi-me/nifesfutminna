import Link from "next/link";
import { Icon } from "@/components/dashboard/Icon";
import { ProfileCardShell } from "./ProfileCardShell";

export interface MemberProfileCardData {
  id: string;
  name: string;
  photoUrl?: string | null;
  family?: string | null;
  unit?: string | null;
  campus?: string | null;
  badge?: string | null;
  birthdayLabel?: string | null;
}

export function MemberProfileCard({
  member,
  href,
  showViewButton = true,
  badgeTone = "brand",
  imagePosition = "center 22%",
  sizes,
  priority,
  personRowVariant = "directory",
}: {
  member: MemberProfileCardData;
  href: string;
  showViewButton?: boolean;
  badgeTone?: "brand" | "light";
  imagePosition?: string;
  sizes?: string;
  priority?: boolean;
  personRowVariant?: "directory" | "birthday";
}) {
  return (
    <ProfileCardShell
      name={member.name}
      photoUrl={member.photoUrl}
      href={href}
      ariaLabel={`View member profile for ${member.name}`}
      badge={member.badge}
      badgeTone={badgeTone}
      imagePosition={imagePosition}
      sizes={sizes}
      priority={priority}
      personRowVariant={personRowVariant}
      topRight={
        showViewButton ? (
          <Link
            href={href}
            aria-label={`View member profile for ${member.name}`}
            title="View member profile"
            className="pointer-events-auto grid h-8 w-8 place-items-center rounded-full border border-white/30 bg-black/30 text-white backdrop-blur transition hover:border-white hover:bg-white hover:text-[#111016] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95 motion-reduce:transition-none"
          >
            <Icon name="eye" className="h-4 w-4" />
          </Link>
        ) : null
      }
    >
      <h3 className="line-clamp-2 break-words font-display text-[13px] font-extrabold leading-4 tracking-[-0.02em] text-white sm:text-sm">
        {member.name}
      </h3>
      <dl className="mt-1.5 space-y-0.5 text-[10px] leading-4 text-white/80">
        <div className="flex min-w-0 gap-1">
          <dt className="shrink-0 font-semibold text-white/60">Family</dt>
          <dd className="truncate" title={member.family ?? undefined}>{member.family || "—"}</dd>
        </div>
        <div className="flex min-w-0 gap-1">
          <dt className="shrink-0 font-semibold text-white/60">Unit</dt>
          <dd className="truncate" title={member.unit ?? undefined}>{member.unit || "—"}</dd>
        </div>
      </dl>
      <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="rounded-full border border-white/20 bg-white/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] text-white/90">
          {member.campus || "Campus"}
        </span>
        {member.birthdayLabel ? (
          <span className="rounded-full bg-[#c2186f] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] text-white">
            {member.birthdayLabel}
          </span>
        ) : null}
      </div>
    </ProfileCardShell>
  );
}
