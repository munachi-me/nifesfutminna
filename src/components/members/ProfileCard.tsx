import Link from "next/link";
import type { ReactNode } from "react";
import { ProfileImage } from "@/components/media/ProfileImage";
import type { ImageFit } from "@/lib/images/presentation";

export interface ProfileCardData {
  id: string;
  name: string;
  photoUrl?: string | null;
  positions?: string[];
  classifications?: string[];
  campus?: string | null;
  department?: string | null;
  academicLevel?: string | null;
  description?: string | null;
  href?: string | null;
  personRowVariant?: "directory" | "leadership";
}

export function ProfileCard({
  member,
  tone = "app",
  href,
  compact = false,
  imageFit = "cover",
  imagePosition = "center 24%",
  footer,
}: {
  member: ProfileCardData;
  tone?: "app" | "public";
  href?: string;
  compact?: boolean;
  imageFit?: ImageFit;
  imagePosition?: string;
  footer?: ReactNode;
}) {
  const publicTone = tone === "public";
  const meta = [member.campus, member.department, member.academicLevel ? `${member.academicLevel}L` : null].filter(Boolean).join(" · ");
  const primaryPosition = member.positions?.[0];

  const cardHref = href ?? member.href;

  return (
    <article
      data-person-row={member.personRowVariant}
      data-compact={compact ? "true" : undefined}
      className={`group relative flex h-full min-w-0 max-w-full flex-col overflow-hidden border shadow-[0_1px_2px_rgba(17,16,22,0.04)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(17,16,22,0.08)] ${
        compact ? "rounded-xl" : "rounded-2xl"
      } ${
        publicTone ? "border-[#111016]/12 bg-[#faf7f0]" : "border-[var(--app-border)] bg-[var(--app-surface)]"
      }`}
    >
      {cardHref ? (
        <Link
          href={cardHref}
          aria-label={`View ${member.name}`}
          className="absolute inset-0 z-10 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--app-brand-solid)]"
        />
      ) : null}
      <div data-profile-image className={`relative aspect-square w-full overflow-hidden bg-[var(--app-surface-muted)] ${compact ? "rounded-t-xl" : "rounded-t-2xl"}`}>
        <ProfileImage
          name={member.name}
          src={member.photoUrl}
          sizes={compact ? "(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 480px) 33vw, 50vw" : undefined}
          fit={imageFit}
          position={imagePosition}
          className="transition duration-300 group-hover:scale-[1.015]"
        />
        {member.positions?.length ? (
          <span className={`absolute truncate rounded-full font-bold uppercase shadow-sm ${
            compact ? "left-2 top-2 max-w-[calc(100%-1rem)] px-2 py-0.5 text-[9px] tracking-[0.06em]" : "left-3 top-3 max-w-[calc(100%-1.5rem)] px-2.5 py-1 text-[10px] tracking-[0.08em]"
          } ${publicTone ? "bg-[#111016] text-white" : "bg-[var(--app-brand-solid)] text-white"}`}>
            {primaryPosition}
          </span>
        ) : null}
      </div>
      <div className={`flex flex-1 flex-col ${compact ? "gap-1 p-2" : "gap-2.5 p-3.5"}`}>
        <div className="min-w-0">
          <h3 className={`font-display tracking-[-0.02em] ${compact ? "line-clamp-2 break-words text-[12px] font-bold leading-4 sm:text-[13px]" : "break-words text-[15px] font-extrabold leading-tight"} ${publicTone ? "text-[#111016]" : "text-[var(--app-text)]"}`}>{member.name}</h3>
          {meta ? <p className={`line-clamp-2 font-medium ${compact ? "mt-0.5 break-words text-[9px] leading-3.5 sm:text-[10px]" : "mt-0.5 break-words text-[10px] leading-4"} ${publicTone ? "text-[#6c6570]" : "text-[var(--app-text-muted)]"}`}>{meta}</p> : null}
          {member.description ? (
            <p className={`${compact ? "mt-1 line-clamp-2 break-words text-[9px] leading-3.5 sm:text-[10px]" : "mt-1.5 line-clamp-2 break-words text-[11px] leading-4"} ${publicTone ? "text-[#5c5661]" : "text-[var(--app-text-secondary)]"}`}>{member.description}</p>
          ) : null}
          {member.positions && member.positions.length > 1 ? (
            <p className={`${compact ? "mt-1 line-clamp-1 text-[8px] tracking-[0.06em]" : "mt-1 line-clamp-1 text-[9px] tracking-[0.06em]"} font-semibold uppercase ${publicTone ? "text-[#8b8490]" : "text-[var(--app-text-subtle)]"}`}>
              {member.positions.slice(1).join(" · ")}
            </p>
          ) : null}
          {member.classifications?.length ? (
            <p className={`${compact ? "mt-0.5 line-clamp-1 text-[8px]" : "mt-0.5 line-clamp-1 text-[9px]"} font-medium ${publicTone ? "text-[#8b8490]" : "text-[var(--app-text-subtle)]"}`}>
              {member.classifications.join(" · ")}
            </p>
          ) : null}
        </div>

        {footer}
      </div>
    </article>
  );
}
