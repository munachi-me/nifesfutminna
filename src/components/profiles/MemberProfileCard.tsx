import { Icon } from "@/components/dashboard/Icon";
import { isValidContactPhone, phoneHref, whatsappHref } from "@/modules/leadership/leadership.rules";
import { campusShortName } from "@/lib/campus-label";
import { ProfileCardShell } from "./ProfileCardShell";
import { BirthdayNoteAction } from "@/components/birthdays/BirthdayNoteAction";

export interface MemberProfileCardData {
  id: string;
  name: string;
  photoUrl?: string | null;
  family?: string | null;
  unit?: string | null;
  campus?: string | null;
  badge?: string | null;
  birthdayLabel?: string | null;
  phone?: string | null;
  isExco?: boolean;
}

const iconButtonClass =
  "pointer-events-auto grid h-10 w-10 place-items-center rounded-full border border-white/50 bg-[#111016]/75 text-white shadow-sm backdrop-blur transition hover:border-white hover:bg-white hover:text-[#111016] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95 motion-reduce:transition-none";

function campusLabel(campus?: string | null): string | null {
  return campusShortName(campus);
}

export function MemberProfileCard({
  member,
  href,
  badgeTone = "brand",
  imagePosition = "center 22%",
  sizes,
  priority,
  personRowVariant = "directory",
  noteRecipient,
}: {
  member: MemberProfileCardData;
  href: string;
  badgeTone?: "brand" | "light";
  imagePosition?: string;
  sizes?: string;
  priority?: boolean;
  personRowVariant?: "directory" | "birthday";
  noteRecipient?: { id: string; name: string } | null;
}) {
  const canContact = Boolean(member.isExco && isValidContactPhone(member.phone));
  const callHref = canContact ? phoneHref(member.phone!) : null;
  const chatHref = canContact ? whatsappHref(member.phone) : null;
  const meta = [campusLabel(member.campus), member.family, member.unit].filter(Boolean).join(" • ") || "NIFES member";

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
      <p className="mt-1 truncate text-[10px] font-semibold uppercase leading-4 tracking-[0.02em] text-[var(--app-text-muted)]" title={meta}>
        {meta}
      </p>
      {member.birthdayLabel ? (
        <p className="mt-1 truncate text-[9px] font-extrabold uppercase tracking-[0.08em] text-[var(--app-brand-text)]">
          {member.birthdayLabel}
        </p>
      ) : null}
      {noteRecipient ? (
        <div className="relative z-20 mt-2">
          <BirthdayNoteAction recipientId={noteRecipient.id} recipientName={noteRecipient.name} />
        </div>
      ) : null}
    </ProfileCardShell>
  );
}
