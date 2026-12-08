import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/dashboard/Icon";
import { ProfileImage } from "@/components/media/ProfileImage";
import { isValidContactEmail, isValidContactPhone, phoneHref, whatsappHref } from "@/modules/leadership/leadership.rules";

export interface ProfileCardData {
  id: string;
  name: string;
  photoUrl?: string | null;
  positions?: string[];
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
  footer,
}: {
  member: ProfileCardData;
  tone?: "app" | "public";
  showContact?: boolean;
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

  return (
    <article
      data-person-row={member.personRowVariant}
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border shadow-[0_1px_2px_rgba(17,16,22,0.04)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(17,16,22,0.08)] ${
        publicTone ? "border-[#111016]/12 bg-[#faf7f0]" : "border-[var(--app-border)] bg-[var(--app-surface)]"
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-t-2xl bg-[var(--app-surface-muted)] sm:aspect-[5/4]">
        <ProfileImage name={member.name} src={member.photoUrl} className="transition duration-300 group-hover:scale-[1.015]" />
        {member.positions?.length ? (
          <span className={`absolute left-3 top-3 max-w-[calc(100%-1.5rem)] truncate rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] shadow-sm ${
            publicTone ? "bg-[#111016] text-white" : "bg-[var(--app-brand-solid)] text-white"
          }`}>
            {primaryPosition}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className={`font-display text-lg font-extrabold leading-tight tracking-[-0.02em] ${publicTone ? "text-[#111016]" : "text-[var(--app-text)]"}`}>{member.name}</h3>
          {meta ? <p className={`mt-1 text-[11px] font-medium ${publicTone ? "text-[#6c6570]" : "text-[var(--app-text-muted)]"}`}>{meta}</p> : null}
          {member.description ? (
            <p className={`mt-2 line-clamp-3 text-xs leading-5 ${publicTone ? "text-[#5c5661]" : "text-[var(--app-text-secondary)]"}`}>{member.description}</p>
          ) : null}
          {member.positions && member.positions.length > 1 ? (
            <p className={`mt-2 line-clamp-2 text-[10px] font-semibold uppercase tracking-[0.08em] ${publicTone ? "text-[#8b8490]" : "text-[var(--app-text-subtle)]"}`}>
              {member.positions.slice(1).join(" · ")}
            </p>
          ) : null}
        </div>

        {showContact ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {callHref ? (
              <a href={callHref} aria-label={`Call ${member.name}`} title={`Call ${member.phone}`} className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${contactClass}`}>
                <Icon name="phone" className="h-3.5 w-3.5" />
              </a>
            ) : null}
            {emailHref ? (
              <a href={emailHref} aria-label={`Email ${member.name}`} title={member.email ?? undefined} className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${contactClass}`}>
                <Icon name="mail" className="h-3.5 w-3.5" />
              </a>
            ) : null}
            {chatHref ? (
              <a href={chatHref} target="_blank" rel="noreferrer" aria-label={`Chat with ${member.name} on WhatsApp`} title={`WhatsApp ${member.name}`} className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${contactClass}`}>
                <Icon name="whatsapp" className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </div>
        ) : null}

        {footer}
        {member.href ? (
          <Link
            href={member.href}
            className={`mt-auto inline-flex items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-xs font-bold transition ${
              publicTone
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
