import type { ReactNode } from "react";
import type { AttendanceKpi } from "@/modules/attendance/attendance-kpi.service";
import type { AttendanceHistoryItem } from "@/modules/attendance/attendance-history.service";
import { ProfileImage } from "@/components/media/ProfileImage";
import { Icon } from "@/components/dashboard/Icon";
import { formatDateTimeWAT } from "@/lib/datetime";
import { isValidContactEmail, isValidContactPhone, phoneHref, whatsappHref } from "@/modules/leadership/leadership.rules";
import { campusShortName } from "@/lib/campus-label";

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
  memberSince?: string | null;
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

function campusLabel(member: MemberProfileData): string {
  return campusShortName(member.campusName) ?? "Not set";
}

function forumLabel(member: MemberProfileData): string {
  return member.families.map((family) => `${family.name} (${family.level}L)`).join(", ") || "Not set";
}

function HeaderChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-[var(--app-border)] bg-[var(--app-surface)] px-2.5 py-1 text-[10px] font-semibold text-[var(--app-text-secondary)]">
      <span className="shrink-0 font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">{label}</span>
      <span className="truncate">{value}</span>
    </span>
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
  const canShowPhone = Boolean(member.phone && (showPrivateContact || showPublicPhone));
  const canCall = canShowPhone && isValidContactPhone(member.phone);
  const callHref = canCall ? phoneHref(member.phone!) : null;
  const chatHref = canCall ? whatsappHref(member.phone) : null;
  const emailHref = showPrivateContact && isValidContactEmail(member.email) ? `mailto:${member.email}` : null;
  const designations = [...new Set([...member.positions, ...member.tags])].filter(Boolean);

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

      <div className="px-4 pb-5 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div
            data-profile-avatar
            data-profile-image
            className="relative -mt-10 aspect-square h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-4 border-[var(--app-surface)] bg-[var(--app-surface-muted)] shadow-lg sm:-mt-12 sm:h-28 sm:w-28"
          >
            <ProfileImage name={member.name} src={photoSrc(member)} priority sizes="112px" fit="cover" position="center 24%" />
          </div>

          <div className="min-w-0 flex-1 sm:pt-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 id="member-profile-name" className="break-words font-display text-2xl font-extrabold tracking-[-0.04em] text-[var(--app-text)] sm:text-3xl">
                    {member.name}
                  </h1>
                  {member.birthdayToday ? (
                    <span className="rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-[var(--app-brand-text)]">Birthday today</span>
                  ) : null}
                </div>
              </div>
              {actions ? <div className="shrink-0">{actions}</div> : null}
            </div>

            {designations.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Official designations">
                {designations.map((tag) => (
                  <span key={tag} className="rounded-full bg-[var(--app-brand-solid)] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.06em] text-white">
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}

            <div className="mt-3 flex flex-wrap gap-1.5">
              <HeaderChip label="Campus" value={campusLabel(member)} />
              <HeaderChip label="Forum" value={forumLabel(member)} />
              <HeaderChip label="Units" value={member.units.join(", ") || "Not assigned"} />
            </div>
          </div>
        </div>

        {canShowPhone || emailHref ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--app-border)] pt-4">
            {callHref ? (
              <a href={callHref} className="btn-secondary px-3 py-2 text-xs" aria-label={`Call ${member.name}`}>
                <Icon name="phone" className="h-3.5 w-3.5" /> Call
              </a>
            ) : null}
            {chatHref ? (
              <a href={chatHref} target="_blank" rel="noreferrer noopener" className="btn-secondary px-3 py-2 text-xs" aria-label={`Message ${member.name} on WhatsApp`}>
                <Icon name="whatsapp" className="h-3.5 w-3.5" /> WhatsApp
              </a>
            ) : null}
            {emailHref ? (
              <a href={emailHref} className="btn-secondary px-3 py-2 text-xs" aria-label={`Email ${member.name}`}>
                <Icon name="mail" className="h-3.5 w-3.5" /> Email
              </a>
            ) : null}
            {canShowPhone && member.phone && !showPrivateContact ? (
              <span data-contact-phone className="ml-0.5 text-xs font-semibold text-[var(--app-text-secondary)]">{member.phone}</span>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function KpiCard({
  label,
  value,
  detail,
  accent = false,
  dataAttribute,
}: {
  label: string;
  value: string;
  detail: string;
  accent?: boolean;
  dataAttribute?: Record<string, string>;
}) {
  return (
    <article className="app-panel min-w-0 p-4" {...dataAttribute}>
      <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">{label}</p>
      <p className={`mt-2 truncate font-display text-2xl font-extrabold tracking-[-0.05em] tabular-nums ${accent ? "text-[var(--app-brand-text)]" : "text-[var(--app-text)]"}`}>
        {value}
      </p>
      <p className="mt-1 text-[10px] leading-4 text-[var(--app-text-muted)]">{detail}</p>
    </article>
  );
}

export function MemberKpiOverview({
  member,
  attendance,
}: {
  member: MemberProfileData;
  attendance?: AttendanceKpi | null;
}) {
  const attendanceValue = attendance
    ? attendance.percentage === null
      ? "N/A"
      : `${attendance.percentage}%`
    : "Private";
  const membershipStatus = member.status
    ? member.status.charAt(0) + member.status.slice(1).toLowerCase()
    : "Active";

  return (
    <section data-profile-stats className="grid grid-cols-2 gap-2.5 lg:grid-cols-4" aria-label="Member overview">
      <KpiCard
        label="Attendance"
        value={attendanceValue}
        detail={attendance ? (attendance.percentage === null ? "No finalized sessions yet" : "Across finalized sessions") : "Visible to the member"}
        accent={Boolean(attendance)}
        dataAttribute={attendance ? { "data-attendance-percentage": "" } : { "data-kpi": "attendance-private" }}
      />
      <KpiCard
        label="Services attended"
        value={attendance ? String(attendance.attended) : "Private"}
        detail={attendance ? `${attendance.eligible} eligible sessions` : "Visible to the member"}
      />
      <KpiCard label="Member since" value={member.memberSince ?? "—"} detail="Membership start" />
      <KpiCard label="Membership" value={membershipStatus} detail={member.status === "ACTIVE" ? "General member" : "Current account status"} />
    </section>
  );
}

const STATUS_TONE: Record<AttendanceHistoryItem["status"], string> = {
  PRESENT: "bg-[var(--app-brand-soft)] text-[var(--app-brand-text)]",
  ABSENT: "bg-[var(--app-danger-soft)] text-[var(--app-danger-text)]",
  EXCUSED: "bg-[var(--app-surface-muted)] text-[var(--app-text-secondary)]",
};

export function MemberAttendanceHistory({ items }: { items: AttendanceHistoryItem[] }) {
  return (
    <section className="app-panel overflow-hidden" aria-labelledby="member-attendance-history" data-attendance-history>
      <div className="app-panel-header">
        <div>
          <h2 id="member-attendance-history" className="app-panel-title">Attendance history</h2>
          <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">Your most recent finalized attendance records.</p>
        </div>
        <span className="rounded-full bg-[var(--app-surface-muted)] px-2.5 py-1 text-[10px] font-bold text-[var(--app-text-muted)]">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="px-5 py-5 text-xs text-[var(--app-text-muted)]">No finalized attendance records yet.</p>
      ) : (
        <ul className="divide-y divide-[var(--app-border)]">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--app-text)]">{item.title}</p>
                <p className="mt-0.5 text-[10px] text-[var(--app-text-muted)]">{formatDateTimeWAT(item.date, { dateStyle: "medium", timeStyle: "short" })}</p>
              </div>
              <span className={`rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-[0.06em] ${STATUS_TONE[item.status]}`}>
                {item.status.toLowerCase()}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DetailRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="min-w-0">
      <dt className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">{label}</dt>
      <dd className="mt-1 break-words text-sm leading-5 text-[var(--app-text-secondary)]">{value}</dd>
    </div>
  );
}

function ProfileSection({
  title,
  description,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`app-panel ${className}`}>
      <div className="app-panel-header">
        <div>
          <h2 className="app-panel-title">{title}</h2>
          {description ? <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">{description}</p> : null}
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-4 px-5 py-5 sm:grid-cols-2 sm:px-6">{children}</dl>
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
  const personalRows = showPrivate ? (
    <>
      <DetailRow label="Full name" value={member.name} />
      <DetailRow label="Email" value={member.email} />
      <DetailRow label="Phone" value={member.phone} />
      <DetailRow label="Gender" value={member.gender ? member.gender.charAt(0) + member.gender.slice(1).toLowerCase() : null} />
      <DetailRow label="Matric number" value={member.matricNumber} />
      <DetailRow label="Location" value={member.location} />
    </>
  ) : null;

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {showPrivate ? (
        <ProfileSection title="Personal information" description="Visible only to you.">
          {personalRows}
        </ProfileSection>
      ) : null}
      <ProfileSection title="Academic information" description="Campus and study details.">
        <DetailRow label="Campus" value={campusShortName(member.campusName) ?? member.campusName} />
        <DetailRow label="Department" value={member.department} />
        <DetailRow label="Academic level" value={member.academicLevel ? `${member.academicLevel}L` : null} />
      </ProfileSection>
      <ProfileSection
        title="Fellowship information"
        description={showPrivate ? "Your current forum, units and designations." : "Public fellowship information."}
        className={showPrivate ? "lg:col-span-2" : ""}
      >
        <DetailRow label="Forum" value={member.families.map((family) => `${family.name} (${family.level}L)`).join(", ")} />
        <DetailRow label="Units" value={member.units.join(", ")} />
        <DetailRow label="DCG / cell" value={member.dcgGroups?.join(", ")} />
        <DetailRow label="Official designations" value={[...new Set([...member.positions, ...member.tags])].join(", ")} />
        <DetailRow label="Leadership classification" value={member.classifications?.join(", ")} />
      </ProfileSection>
    </div>
  );
}
