import type { ReactNode } from "react";
import { ProfileImage } from "@/components/media/ProfileImage";
import { PositionBadges } from "@/components/app/PositionBadges";
import { isValidContactEmail, isValidContactPhone, phoneHref } from "@/modules/leadership/leadership.rules";

export interface MemberProfileData {
  id: string;
  name: string;
  photoFileId?: string | null;
  campusName?: string | null;
  department?: string | null;
  academicLevel?: string | null;
  status?: string | null;
  email?: string | null;
  phone?: string | null;
  gender?: string | null;
  location?: string | null;
  matricNumber?: string | null;
  families: { name: string; level: string }[];
  units: string[];
  positions: string[];
  classifications?: string[];
  tags: string[];
}

function photoSrc(member: MemberProfileData): string | null {
  return member.photoFileId ? `/api/members/${member.id}/photo` : null;
}

function ProfileStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 px-2.5 py-2 sm:px-4">
      <p className="truncate text-xs font-extrabold tracking-[-0.02em] text-[var(--app-text)] sm:text-sm" title={value}>{value}</p>
      <p className="mt-0.5 text-[8px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">{label}</p>
    </div>
  );
}

export function MemberProfileHero({
  member,
  showPrivateContact = false,
  showPublicPhone = false,
  actions,
}: {
  member: MemberProfileData;
  showPrivateContact?: boolean;
  showPublicPhone?: boolean;
  actions?: ReactNode;
}) {
  const meta = [member.campusName, member.department, member.academicLevel ? `${member.academicLevel}L` : null].filter(Boolean);
  const emailHref = isValidContactEmail(member.email) ? `mailto:${member.email}` : null;
  const callHref = isValidContactPhone(member.phone) ? phoneHref(member.phone!) : null;
  const forum = member.families[0];
  const stats = [
    { label: "Campus", value: member.campusName?.replace(/\s+Campus$/i, "") || "—" },
    { label: "Level", value: member.academicLevel ? `${member.academicLevel}L` : "—" },
    { label: "Forum", value: forum ? `${forum.name}${member.families.length > 1 ? ` +${member.families.length - 1}` : ""}` : "—" },
  ];

  return (
    <section className="app-panel overflow-hidden" aria-labelledby="member-profile-name" data-profile-hero>
      <div data-profile-cover className="relative h-24 overflow-hidden bg-[var(--app-brand-solid)] sm:h-32">
        <div className="absolute inset-0" aria-hidden>
          <div className="absolute -right-12 -top-20 h-56 w-56 rounded-full border-[28px] border-white/10" />
          <div className="absolute -bottom-28 left-1/4 h-56 w-56 rounded-full border-[24px] border-white/10" />
          <div className="absolute right-6 top-6 hidden text-[10px] font-bold uppercase tracking-[0.3em] text-white/35 sm:block">NIFES FUTMinna</div>
        </div>
        <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-3 sm:inset-x-6">
          <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur-sm">
            Member profile
          </span>
          {actions ? (
            <div className="shrink-0 rounded-full bg-[var(--app-surface)] p-0.5 shadow-sm">{actions}</div>
          ) : (
            <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-white/90">
              NIFES
            </span>
          )}
        </div>
      </div>

      <div className="relative px-4 pb-4 pt-10 sm:px-6 sm:pt-12">
        <div data-profile-avatar className="absolute left-4 top-0 h-20 w-20 -translate-y-1/2 overflow-hidden rounded-full border-4 border-[var(--app-surface)] bg-[var(--app-surface-muted)] shadow-lg sm:left-6 sm:h-24 sm:w-24">
          <ProfileImage name={member.name} src={photoSrc(member)} priority sizes="112px" />
        </div>

        <div className="min-w-0">
          <h1 id="member-profile-name" className="break-words font-display text-xl font-extrabold tracking-[-0.03em] text-[var(--app-text)] sm:text-2xl">{member.name}</h1>
          <p className="mt-0.5 break-words text-xs text-[var(--app-text-muted)]">{meta.join(" · ") || "Profile details not set"}</p>
        </div>

        {member.tags.length > 0 || member.positions.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {member.tags.map((tag) => (
              <span key={`tag-${tag}`} className="rounded-full bg-[var(--app-brand-solid)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">{tag}</span>
            ))}
            {member.positions.filter((position) => !member.tags.includes(position)).slice(0, 6).map((position) => (
              <span key={`position-${position}`} className="rounded-full border border-[var(--app-border)] bg-[var(--app-surface)] px-2 py-0.5 text-[9px] font-semibold text-[var(--app-text-secondary)]">{position}</span>
            ))}
          </div>
        ) : null}
      </div>

      <div data-profile-stats className="grid grid-cols-3 divide-x divide-[var(--app-border)] border-y border-[var(--app-border)] bg-[var(--app-surface-muted)]">
        {stats.map((stat) => <ProfileStat key={stat.label} {...stat} />)}
      </div>

      {showPrivateContact || showPublicPhone ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 px-4 py-2.5 text-[11px] text-[var(--app-text-muted)] sm:px-6">
          {showPrivateContact ? (
            emailHref ? <a href={emailHref} className="font-medium text-[var(--app-link)] hover:underline">{member.email}</a> : <span>Email not provided</span>
          ) : null}
          {callHref ? <a href={callHref} className="font-medium text-[var(--app-link)] hover:underline">{member.phone}</a> : <span>Phone not provided</span>}
        </div>
      ) : null}
    </section>
  );
}
export function MemberProfileDetails({
  member,
  showPrivate = false,
  showPublicPhone = false,
}: {
  member: MemberProfileData;
  showPrivate?: boolean;
  showPublicPhone?: boolean;
}) {
  const details = [
    { label: "Campus", value: member.campusName },
    { label: "Department", value: member.department },
    { label: "Academic level", value: member.academicLevel ? `${member.academicLevel}L` : null },
    { label: "Forum", value: member.families.map((family) => `${family.name} (${family.level}L)`).join(", ") },
    { label: "Units", value: member.units.join(", ") },
    { label: "Leadership classification", value: member.classifications?.join(", ") },
    ...(showPrivate
      ? [
          { label: "Phone", value: member.phone },
          { label: "Email", value: member.email },
          { label: "Gender", value: member.gender },
          { label: "Matric number", value: member.matricNumber },
          { label: "Location", value: member.location },
        ]
      : showPublicPhone
        ? [{ label: "Phone", value: member.phone }]
        : []),
  ];

  return (
    <section className="app-panel" aria-labelledby="member-profile-details">
      <div className="app-panel-header">
        <div>
          <h2 id="member-profile-details" className="app-panel-title">Profile details</h2>
          <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
            {showPrivate
              ? "Contact and account fields are visible within your administrative scope."
              : showPublicPhone
                ? "Main House executive phone numbers are public. Other contact details remain private."
                : "Only public member information is shown."}
          </p>
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-4 px-5 py-5 sm:grid-cols-2 lg:grid-cols-3 sm:px-6">
        {details.map((item) => (
          <div key={item.label}>
            <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">{item.label}</dt>
            <dd className="mt-1 break-words text-sm text-[var(--app-text-secondary)]">{item.value || "—"}</dd>
          </div>
        ))}
        <div className="sm:col-span-2 lg:col-span-3">
          <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Positions and designations</dt>
          <dd className="mt-1"><PositionBadges positions={member.positions} max={12} /></dd>
        </div>
      </dl>
    </section>
  );
}
