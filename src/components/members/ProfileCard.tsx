import Link from "next/link";
import { Icon } from "@/components/dashboard/Icon";
import { ProfileCardShell } from "@/components/profiles/ProfileCardShell";
import type { ImageFit } from "@/lib/images/presentation";
import { isValidContactPhone, phoneHref, whatsappHref } from "@/modules/leadership/leadership.rules";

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

const iconButtonClass =
  "pointer-events-auto grid h-10 w-10 place-items-center rounded-full border border-white/50 bg-[#111016]/75 text-white shadow-sm backdrop-blur transition hover:border-white hover:bg-white hover:text-[#111016] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95 motion-reduce:transition-none";

function shortDesignation(position?: string | null): string | null {
  return position ? position.replace(/\s+(GK|BOSSO)$/i, "") : null;
}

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
  contact?: { phone?: string | null } | null;
}) {
  const canContact = isValidContactPhone(contact?.phone);
  const callHref = canContact ? phoneHref(contact!.phone!) : null;
  const chatHref = canContact ? whatsappHref(contact!.phone) : null;
  const primaryPosition = member.positions?.[0] ?? null;
  const cardHref = href ?? member.href;
  const secondaryPosition = member.positions?.slice(1).join(" · ") ?? null;
  const metaClass = tone === "public" ? "text-[#6c6570]" : "text-[var(--app-text-muted)]";
  const secondaryClass = tone === "public" ? "text-[#8a7f8a]" : "text-[var(--app-text-subtle)]";

  return (
    <ProfileCardShell
      name={member.name}
      photoUrl={member.photoUrl}
      href={cardHref}
      ariaLabel={`View ${member.name}'s profile`}
      badge={shortDesignation(primaryPosition)}
      imagePosition={imagePosition}
      fit={imageFit}
      sizes={compact ? "(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" : undefined}
      tone={tone}
      personRowVariant={member.personRowVariant ?? "leadership"}
      topRight={
        cardHref ? (
          <Link
            href={cardHref}
            aria-label={`View ${member.name}'s profile`}
            title="View profile"
            className={iconButtonClass}
          >
            <Icon name="eye" className="h-4 w-4" />
          </Link>
        ) : null
      }
      contactActions={
        callHref || chatHref ? (
          <>
            {callHref ? (
              <a href={callHref} aria-label={`Call ${member.name}`} title={`Call ${member.name}`} className={iconButtonClass}>
                <Icon name="phone" className="h-4 w-4" />
              </a>
            ) : null}
            {chatHref ? (
              <a
                href={chatHref}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={`Message ${member.name} on WhatsApp`}
                title={`Message ${member.name} on WhatsApp`}
                className={iconButtonClass}
              >
                <Icon name="whatsapp" className="h-4 w-4" />
              </a>
            ) : null}
          </>
        ) : null
      }
    >
      <p className={`mt-1 truncate text-[10px] font-semibold leading-4 ${metaClass}`} title={primaryPosition ?? undefined}>
        {primaryPosition ?? "Council member"}
      </p>
      {secondaryPosition ? (
        <p className={`mt-0.5 truncate text-[9px] font-medium leading-4 ${secondaryClass}`} title={member.positions?.join(" · ")}>
          {secondaryPosition}
        </p>
      ) : null}
      {footer}
    </ProfileCardShell>
  );
}
