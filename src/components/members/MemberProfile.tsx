import type { ReactNode } from "react";
import type { AttendanceKpi } from "@/modules/attendance/attendance-kpi.service";
import { ProfileImage } from "@/components/media/ProfileImage";
import { AttendancePercentage } from "@/components/members/AttendancePercentage";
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
  dcgGroups?: string[];
  tags: string[];
  birthdayToday?: boolean;
}

function photoSrc(member: MemberProfileData): string | null {
  return member.photoFileId ? `/api/members/${member.id}/photo` : null;
}

function OverviewTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="app-panel min-w-0 p-3">
      <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">{label}</p>
      <p className="mt-1 break-words text-sm font-semibold leading-5 text-[var(--app-text)]">{value}</p>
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
  const meta = [member.department, member.academicLevel ? `${member.academicLevel}L` : null].filter(Boolean);
  const emailHref = isValidContactEmail(member.email) ? `mailto:${member.email}` : null;
  const callHref = isValidContactPhone(member.phone) ? phoneHref(member.phone!) : null;

  return (
    <section className="app-panel overflow-hidden" aria-labelledby="member-profile-name" data-profile-hero>
      <div data-profile-cover className="relative h-20 overflow-hidden bg-[var(--app-brand-solid)] sm:h-24">
        <div className="absolute inset-0" aria-hidden>
          <div className="absolute -right-10 -top-16 h-44 w-44 rounded-full border-[24px] border-white/10" />
          <div className="absolute -bottom-24 left-1/4 h-48 w-48 rounded-full border-[20px] border-white/10" />
          <div className="absolute right-5 top-4 hidden text-[9px] font-bold uppercase tracking-[0.3em] text-white/40 sm:block">NIFES FUTMinna</div>
        </div>
        <span className="absolute left-4 top-4 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur-sm sm:left-6">
          Member profile
        </span>
      </div>

      <div className="px-4 pb-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div data-profile-avatar data-profile-image className="relative -mt-10 h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-4 border-[var(--app-surface)] bg-[var(--app-surface-muted)] shadow-lg sm:-mt-12 sm:h-28 sm:w-28">
            <ProfileImage name={member.name} src={photoSrc(member)} priority sizes="112px" fit="cover" position="center 24%" />
          </div>

          <div className="min-w-0 flex-1 sm:pt-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 id="member-profile-name" className="break-words font-display text-xl font-extrabold tracking-[-0.03em] text-[var(--app-text)] sm:text-2xl">{member.name}</h1>
                  {member.birthdayToday ? (
                    <span className="rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-[var(--app-brand-text)]">Birthday today</span>
                  ) : null}
                </div>
                <p className="mt-1 break-words text-xs text-[var(--app-text-muted)]">{meta.join(" · ") || "Profile details not set"}</p>
              </div>
              {actions ? <div className="shrink-0">{actions}</div> : null}
            </div>

            {member.tags.length > 0 || member.positions.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {member.tags.map((tag) => (
                  <span key={`tag-${tag}`} className="rounded-full bg-[var(--app-brand-solid)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">{tag}</span>
                ))}
                {member.positions.filter((position) => !member.tags.includes(position)).map((position) => (
                  <span key={`position-${position}`} className="rounded-full border border-[var(--app-border)] bg-[var(--app-surface)] px-2 py-0.5 text-[9px] font-semibold text-[var(--app-text-secondary)]">{position}</span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {showPrivateContact || showPublicPhone ? (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[var(--app-border)] pt-3 text-[11px] text-[var(--app-text-muted)]">
            {showPrivateContact ? (
              emailHref ? <a href={emailHref} className="font-medium text-[var(--app-link)] hover:underline">{member.email}</a> : <span>Email not provided</span>
            ) : null}
            {callHref ? <a href={callHref} className="font-medium text-[var(--app-link)] hover:underline">{member.phone}</a> : <span>Phone not provided</span>}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function MemberKpiOverview({
  member,
  attendance,
}: {
  member: MemberProfileData;
  attendance?: AttendanceKpi | null;
}) {
  const forum = member.families.map((family) => `${family.name} (${family.level}L)`).join(", ") || "Not set";
  const units = member.units.join(", ") || "Not assigned";

  return (
    <section
      data-profile-stats
      className={`grid gap-2.5 sm:grid-cols-2 ${attendance ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}
      aria-label="Member overview"
    >
      <OverviewTile label="Campus" value={member.campusName?.replace(/\s+Campus$/i, "") || "Not set"} />
      <OverviewTile label="Forum" value={forum} />
      <OverviewTile label="Units" value={units} />
      {attendance ? <AttendancePercentage kpi={attendance} /> : null}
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
    { label: "Department", value: member.department },
    { label: "Academic level", value: member.academicLevel ? `${member.academicLevel}L` : null },
    { label: "Leadership classification", value: member.classifications?.join(", ") },
    { label: "DCG / cell", value: member.dcgGroups?.join(", ") },
    ...((showPrivate || showPublicPhone) ? [{ label: "Phone", value: member.phone }] : []),
    ...(showPrivate
      ? [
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
      </dl>
    </section>
  );
}
