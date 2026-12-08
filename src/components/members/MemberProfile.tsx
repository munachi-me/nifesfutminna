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
  tags: string[];
}

function photoSrc(member: MemberProfileData): string | null {
  return member.photoFileId ? `/api/members/${member.id}/photo` : null;
}

export function MemberProfileHero({
  member,
  showPrivateContact = false,
  actions,
}: {
  member: MemberProfileData;
  showPrivateContact?: boolean;
  actions?: ReactNode;
}) {
  const meta = [member.campusName, member.department, member.academicLevel ? `${member.academicLevel}L` : null].filter(Boolean);
  const emailHref = isValidContactEmail(member.email) ? `mailto:${member.email}` : null;
  const callHref = isValidContactPhone(member.phone) ? phoneHref(member.phone!) : null;
  return (
    <section className="app-panel overflow-hidden" aria-labelledby="member-profile-name">
      <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[var(--app-border)] bg-[var(--app-surface-muted)] sm:aspect-[16/9]">
        <ProfileImage name={member.name} src={photoSrc(member)} priority className="object-top" sizes="(min-width: 1024px) 70vw, 100vw" />
        <span className="absolute left-4 top-4 rounded-full bg-[var(--app-brand-solid)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white shadow-sm">
          Member profile
        </span>
      </div>
      <div className="px-5 py-5 sm:px-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 id="member-profile-name" className="font-display text-2xl font-extrabold tracking-[-0.03em] text-[var(--app-text)] sm:text-3xl">{member.name}</h1>
            <p className="mt-1 text-sm text-[var(--app-text-muted)]">{meta.join(" · ") || "Profile details not set"}</p>
          </div>
          {actions}
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {member.tags.map((tag) => (
            <span key={`tag-${tag}`} className="rounded-full bg-[var(--app-brand-solid)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">{tag}</span>
          ))}
          {member.positions.filter((position) => !member.tags.includes(position)).slice(0, 6).map((position) => (
            <span key={`position-${position}`} className="rounded-full border border-[var(--app-border)] bg-[var(--app-surface)] px-2.5 py-1 text-[10px] font-semibold text-[var(--app-text-secondary)]">{position}</span>
          ))}
        </div>
      </div>
      {showPrivateContact ? (
        <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--app-border)] px-5 py-3 text-xs text-[var(--app-text-muted)] sm:px-7">
          {emailHref ? <a href={emailHref} className="font-medium text-[var(--app-link)] hover:underline">{member.email}</a> : <span>Email not provided</span>}
          {callHref ? <a href={callHref} className="font-medium text-[var(--app-link)] hover:underline">{member.phone}</a> : <span>Phone not provided</span>}
        </div>
      ) : null}
    </section>
  );
}
export function MemberProfileDetails({
  member,
  showPrivate = false,
}: {
  member: MemberProfileData;
  showPrivate?: boolean;
}) {
  const details = [
    { label: "Campus", value: member.campusName },
    { label: "Department", value: member.department },
    { label: "Academic level", value: member.academicLevel ? `${member.academicLevel}L` : null },
    { label: "Forum", value: member.families.map((family) => `${family.name} (${family.level}L)`).join(", ") },
    { label: "Units", value: member.units.join(", ") },
    ...(showPrivate
      ? [
          { label: "Phone", value: member.phone },
          { label: "Email", value: member.email },
          { label: "Gender", value: member.gender },
          { label: "Matric number", value: member.matricNumber },
          { label: "Location", value: member.location },
        ]
      : []),
  ];

  return (
    <section className="app-panel" aria-labelledby="member-profile-details">
      <div className="app-panel-header">
        <div>
          <h2 id="member-profile-details" className="app-panel-title">Profile details</h2>
          <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
            {showPrivate ? "Contact and account fields are visible within your administrative scope." : "Only public member information is shown."}
          </p>
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-4 px-5 py-5 sm:grid-cols-2 lg:grid-cols-3 sm:px-6">
        {details.map((item) => (
          <div key={item.label}>
            <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">{item.label}</dt>
            <dd className="mt-1 text-sm text-[var(--app-text-secondary)]">{item.value || "—"}</dd>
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
