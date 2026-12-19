import type { ReactNode } from "react";
import { ProfileImage } from "@/components/media/ProfileImage";
import type { ImageFit } from "@/lib/images/presentation";

export type ProfileCardTone = "public" | "app";

/**
 * Shared square portrait card foundation. The photograph and the member
 * information are separate sections so long names and metadata never cover
 * the image or change the image proportions.
 */
export function ProfileCardShell({
  name,
  photoUrl,
  href,
  ariaLabel,
  badge,
  badgeTone = "brand",
  topRight,
  contactActions,
  children,
  personRowVariant,
  imagePosition = "center 22%",
  fit = "cover",
  sizes = "(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw",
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
  contactActions?: ReactNode;
  children: ReactNode;
  personRowVariant?: "leadership" | "directory" | "birthday";
  imagePosition?: string;
  fit?: ImageFit;
  sizes?: string;
  priority?: boolean;
  tone?: ProfileCardTone;
  className?: string;
}) {
  const isPublic = tone === "public";

  return (
    <article
      data-person-row={personRowVariant}
      data-profile-card={personRowVariant}
      data-compact="true"
      className={`group relative isolate flex h-full min-w-0 flex-col rounded-[1.35rem] p-2 transition duration-300 focus-within:ring-2 focus-within:ring-[#c2186f] focus-within:ring-offset-2 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
        isPublic
          ? "border border-[#111016]/10 bg-[#fbf7ef] shadow-[0_1px_2px_rgba(17,16,22,0.04)] hover:shadow-[0_14px_30px_-20px_rgba(17,16,22,0.35)] focus-within:ring-offset-[#f3efe6]"
          : "border border-[var(--app-border)] bg-[var(--app-surface)] shadow-[0_1px_2px_rgba(17,16,22,0.04)] hover:shadow-[0_14px_30px_-20px_rgba(17,16,22,0.35)] focus-within:ring-offset-[var(--app-bg)]"
      } ${className}`}
    >
      <div
        data-profile-image
        className="relative aspect-square w-full shrink-0 overflow-hidden rounded-[1.05rem] bg-[#211d2b]"
      >
        <ProfileImage
          name={name}
          src={photoUrl}
          sizes={sizes}
          priority={priority}
          fit={fit}
          position={imagePosition}
          className="transition duration-500 group-hover:scale-[1.025] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />

        {badge ? (
          <span
            className={`pointer-events-none absolute left-2 top-2 z-20 max-w-[calc(100%-3.75rem)] truncate rounded-full px-2 py-1 text-[8px] font-extrabold uppercase tracking-[0.06em] shadow-sm backdrop-blur sm:left-2.5 sm:top-2.5 sm:text-[9px] ${
              badgeTone === "light" ? "bg-white/90 text-[#111016]" : "bg-[#c2186f] text-white"
            }`}
            title={badge}
          >
            {badge}
          </span>
        ) : null}

        {topRight ? <div className="absolute right-2 top-2 z-30 sm:right-2.5 sm:top-2.5">{topRight}</div> : null}

        {contactActions ? (
          <div className="absolute bottom-2 right-2 z-30 flex items-center gap-1.5 sm:bottom-2.5 sm:right-2.5">
            {contactActions}
          </div>
        ) : null}
      </div>

      {href ? (
        <a
          href={href}
          aria-hidden="true"
          tabIndex={-1}
          className="absolute inset-0 z-10 rounded-[1.35rem]"
        />
      ) : null}

      <div className="min-w-0 px-1 pb-1 pt-2.5">
        <h3
          title={name}
          aria-label={ariaLabel ?? name}
          className={`truncate whitespace-nowrap font-display text-[13px] font-extrabold leading-5 tracking-[-0.02em] sm:text-sm ${
            isPublic ? "text-[#111016]" : "text-[var(--app-text)]"
          }`}
        >
          {name}
        </h3>
        {children}
      </div>
    </article>
  );
}
