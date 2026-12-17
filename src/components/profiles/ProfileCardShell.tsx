import Link from "next/link";
import type { ReactNode } from "react";
import { ProfileImage } from "@/components/media/ProfileImage";
import type { ImageFit } from "@/lib/images/presentation";

export type ProfileCardTone = "public" | "app";

/**
 * Shared portrait-card foundation for public leadership, member directory and
 * birthday cards. The variants supply their own information and actions while
 * this shell keeps image proportions, overlays and focus behaviour consistent.
 */
export function ProfileCardShell({
  name,
  photoUrl,
  href,
  ariaLabel,
  badge,
  badgeTone = "brand",
  topRight,
  children,
  personRowVariant,
  imagePosition = "center 22%",
  fit = "cover",
  sizes = "(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 480px) 33vw, 50vw",
  priority = false,
  tone = "app",
  className = "",
}: {
  name: string;
  photoUrl?: string | null;
  href?: string | null;
  ariaLabel?: string;
  badge?: string | null;
  badgeTone?: "brand" | "light";
  topRight?: ReactNode;
  children: ReactNode;
  personRowVariant?: "leadership" | "directory" | "birthday";
  imagePosition?: string;
  fit?: ImageFit;
  sizes?: string;
  priority?: boolean;
  tone?: ProfileCardTone;
  className?: string;
}) {
  return (
    <article
      data-person-row={personRowVariant}
      data-profile-card={personRowVariant}
      data-compact="true"
      className={`group relative isolate aspect-[4/5] min-w-0 overflow-hidden rounded-[1.25rem] border shadow-[0_2px_10px_rgba(17,16,22,0.08)] transition duration-300 focus-within:ring-2 focus-within:ring-[#c2186f] focus-within:ring-offset-2 hover:-translate-y-0.5 hover:shadow-[0_18px_38px_-18px_rgba(17,16,22,0.42)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
        tone === "public"
          ? "border-[#111016]/15 bg-[#17151f] focus-within:ring-offset-[#f3efe6]"
          : "border-[var(--app-border)] bg-[#17151f] focus-within:ring-offset-[var(--app-bg)]"
      } ${className}`}
    >
      <div data-profile-image className="absolute inset-0 overflow-hidden bg-[#211d2b]">
        <ProfileImage
          name={name}
          src={photoUrl}
          sizes={sizes}
          priority={priority}
          fit={fit}
          position={imagePosition}
          className="transition duration-500 group-hover:scale-[1.035] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </div>

      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(180deg,rgba(12,10,18,0.08)_0%,rgba(12,10,18,0.02)_32%,rgba(12,10,18,0.34)_58%,rgba(12,10,18,0.92)_100%)]"
      />

      {href ? (
        <Link
          href={href}
          aria-label={ariaLabel ?? `View ${name}`}
          className="absolute inset-0 z-10 rounded-[1.25rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#ff9bce]"
        />
      ) : null}

      {badge ? (
        <span
          className={`absolute left-2.5 top-2.5 z-20 max-w-[calc(100%-3.5rem)] truncate rounded-full px-2 py-1 text-[8px] font-extrabold uppercase tracking-[0.06em] shadow-sm backdrop-blur sm:px-2.5 sm:text-[9px] sm:tracking-[0.08em] ${
            badgeTone === "light" ? "bg-white/90 text-[#111016]" : "bg-[#c2186f] text-white"
          }`}
          title={badge}
        >
          {badge}
        </span>
      ) : null}

      {topRight ? <div className="absolute right-2.5 top-2.5 z-30">{topRight}</div> : null}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3 sm:p-3.5">
        {children}
      </div>
    </article>
  );
}
