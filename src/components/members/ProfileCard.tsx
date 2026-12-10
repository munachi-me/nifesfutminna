import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/dashboard/Icon";
import { ProfileImage } from "@/components/media/ProfileImage";
import type { ImageFit } from "@/lib/images/presentation";
import { isValidContactEmail, isValidContactPhone, phoneHref, whatsappHref } from "@/modules/leadership/leadership.rules";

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
  phone?: string | null;
  email?: string | null;
  href?: string | null;
  actionLabel?: string;
  personRowVariant?: "directory" | "leadership";
}

export function ProfileCard({
  member,
  tone = "app",
  showContact = false,
  showPhoneText = true,
  compact = false,
  imageFit = "cover",
  imagePosition = "center 24%",
  footer,
}: {
  member: ProfileCardData;
  tone?: "app" | "public";
  showContact?: boolean;
  showPhoneText?: boolean;
  compact?: boolean;
  imageFit?: ImageFit;
  imagePosition?: string;
  footer?: ReactNode;
}) {
  const publicTone = tone === "public";
  const meta = [member.campus, member.department, member.academicLevel ? `${member.academicLevel}L` : null].filter(Boolean).join(" · ");
  const primaryPosition = member.positions?.[0];
  const callHref = isValidContactPhone(member.phone) ? phoneHref(member.phone!) : null;
  const emailHref = isValidContactEmail(member.email) ? `mailto:${member.email}` : null;
  const chatHref = whatsappHref(member.phone);
  const contactClass = publicTone
    ? "border-[#111016]/15 bg-[#f1ece2] text-[#111016] hover:border-[#c2186f]/45 hover:text-[#c2186f]"
    : "border-[var(--app-border)] bg-[var(--app-surface-muted)] text-[var(--app-text-secondary)] hover:border-[var(--app-brand-solid)]/40 hover:text-[var(--app-link)]";
  const iconClass = compact ? "h-7 w-7" : "h-8 w-8";
  const iconSize = compact ? "h-3 w-3" : "h-3.5 w-3.5";

  return (
    <article
      data-person-row={member.personRowVariant}
      data-compact={compact ? "true" : undefined}
      className={`group flex h-full min-w-0 max-w-full flex-col overflow-hidden border shadow-[0_1px_2px_rgba(17,16,22,0.04)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(17,16,22,0.08)] ${
        compact ? "rounded-xl" : "rounded-2xl"
      } ${
        publicTone ? "border-[#111016]/12 bg-[#faf7f0]" : "border-[var(--app-border)] bg-[var(--app-surface)]"
      }`}
    >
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

        {showContact ? (
          <div className="flex flex-wrap items-center gap-1">
            {callHref ? (
              <a href={callHref} aria-label={`Call ${member.name}`} title={`Call ${member.name}`} className={`inline-flex items-center justify-center rounded-full border transition ${iconClass} ${contactClass}`}>
                <Icon name="phone" className={iconSize} />
              </a>
            ) : null}
            {emailHref ? (
              <a href={emailHref} aria-label={`Email ${member.name}`} title={member.email ?? undefined} className={`inline-flex items-center justify-center rounded-full border transition ${iconClass} ${contactClass}`}>
                <Icon name="mail" className={iconSize} />
              </a>
            ) : null}
            {chatHref ? (
              <a href={chatHref} target="_blank" rel="noreferrer" aria-label={`Chat with ${member.name} on WhatsApp`} title={`WhatsApp ${member.name}`} className={`inline-flex items-center justify-center rounded-full border transition ${iconClass} ${contactClass}`}>
                <Icon name="whatsapp" className={iconSize} />
              </a>
            ) : null}
            {showPhoneText ? (
              callHref ? (
                <a href={callHref} className={`ml-1 text-[11px] font-semibold hover:underline ${publicTone ? "text-[#c2186f]" : "text-[var(--app-link)]"}`}>
                  {member.phone}
                </a>
              ) : (
                <span className={`ml-1 text-[11px] font-medium ${publicTone ? "text-[#6c6570]" : "text-[var(--app-text-muted)]"}`}>Phone not provided</span>
              )
            ) : null}
          </div>
        ) : null}

        {footer}
        {member.href ? (
          <Link
            href={member.href}
            className={`mt-auto inline-flex items-center gap-1 font-bold transition ${
              compact ? "self-end pt-0.5 text-[10px]" : "justify-center rounded-full border px-2.5 py-1.5 text-[11px]"
            } ${
              compact
                ? publicTone
                  ? "text-[#c2186f] hover:text-[#111016]"
                  : "text-[var(--app-link)] hover:underline"
                : publicTone
                  ? "border-[#111016]/20 text-[#111016] hover:border-[#c2186f] hover:text-[#c2186f]"
                  : "border-[var(--app-border)] text-[var(--app-text)] hover:border-[var(--app-brand-solid)]/40 hover:text-[var(--app-link)]"
            }`}
          >
            {member.actionLabel ?? "View member"} <span aria-hidden>→</span>
          </Link>
        ) : null}
      </div>
    </article>
  );
}
