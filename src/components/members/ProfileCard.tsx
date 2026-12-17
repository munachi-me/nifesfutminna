import { Icon } from "@/components/dashboard/Icon";
import { ProfileCardShell } from "@/components/profiles/ProfileCardShell";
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
  href?: string | null;
  personRowVariant?: "directory" | "leadership";
}

const contactButtonClass =
  "pointer-events-auto relative z-30 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-black/30 text-white backdrop-blur transition hover:border-white hover:bg-white hover:text-[#111016] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95 motion-reduce:transition-none";

export function ProfileCard({
  member,
  tone = "app",
  href,
  compact = false,
  imageFit = "cover",
  imagePosition = "center 20%",
  footer,
  contact,
}: {
  member: ProfileCardData;
  tone?: "app" | "public";
  href?: string;
  compact?: boolean;
  imageFit?: ImageFit;
  imagePosition?: string;
  footer?: React.ReactNode;
  contact?: { phone?: string | null; email?: string | null } | null;
}) {
  const callHref = isValidContactPhone(contact?.phone) ? phoneHref(contact!.phone!) : null;
  const chatHref = isValidContactPhone(contact?.phone) ? whatsappHref(contact!.phone) : null;
  const emailHref = isValidContactEmail(contact?.email) ? `mailto:${contact!.email!.trim()}` : null;
  const hasContact = Boolean(callHref || chatHref || emailHref);
  const meta = [member.campus, member.department, member.academicLevel ? `${member.academicLevel}L` : null].filter(Boolean).join(" · ");
  const primaryPosition = member.positions?.[0];
  const cardHref = href ?? member.href;

  return (
    <ProfileCardShell
      name={member.name}
      photoUrl={member.photoUrl}
      href={cardHref}
      ariaLabel={`View ${member.name}'s profile`}
      badge={primaryPosition}
      imagePosition={imagePosition}
      fit={imageFit}
      sizes={compact ? "(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 480px) 33vw, 50vw" : undefined}
      tone={tone}
      personRowVariant={member.personRowVariant ?? "leadership"}
    >
      <h3 className={`line-clamp-2 break-words font-display font-extrabold leading-tight tracking-[-0.02em] text-white ${compact ? "text-[13px] sm:text-sm" : "text-base"}`}>
        {member.name}
      </h3>
      {meta ? (
        <p className={`mt-0.5 line-clamp-1 break-words font-medium text-white/70 ${compact ? "text-[9px] leading-3.5" : "text-[10px] leading-4"}`}>{meta}</p>
      ) : null}
      {member.description ? (
        <p className="mt-0.5 line-clamp-2 break-words text-[9px] leading-3.5 text-white/60">{member.description}</p>
      ) : null}
      {member.positions && member.positions.length > 1 ? (
        <p className="mt-0.5 line-clamp-1 text-[8px] font-semibold uppercase tracking-[0.06em] text-white/50">
          {member.positions.slice(1).join(" · ")}
        </p>
      ) : null}
      {member.classifications?.length ? (
        <p className="mt-0.5 line-clamp-1 text-[8px] font-medium text-white/50">{member.classifications.join(" · ")}</p>
      ) : null}

      {hasContact ? (
        <div className="mt-2 flex items-center gap-1.5" aria-label={`Contact ${member.name}`}>
          {callHref ? (
            <a href={callHref} aria-label={`Call ${member.name}`} title={`Call ${member.name}`} className={contactButtonClass}>
              <Icon name="phone" className="h-3.5 w-3.5" />
            </a>
          ) : null}
          {chatHref ? (
            <a href={chatHref} target="_blank" rel="noreferrer noopener" aria-label={`Message ${member.name} on WhatsApp`} title={`Message ${member.name} on WhatsApp`} className={contactButtonClass}>
              <Icon name="whatsapp" className="h-3.5 w-3.5" />
            </a>
          ) : null}
          {emailHref ? (
            <a href={emailHref} aria-label={`Email ${member.name}`} title={`Email ${member.name}`} className={contactButtonClass}>
              <Icon name="mail" className="h-3.5 w-3.5" />
            </a>
          ) : null}
        </div>
      ) : null}

      {footer}
    </ProfileCardShell>
  );
}
