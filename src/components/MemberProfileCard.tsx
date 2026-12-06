import Image from "next/image";
import { Icon } from "@/components/dashboard/Icon";

export interface MemberProfileCardData {
  id?: string;
  name: string;
  photoUrl?: string | null;
  roles?: string[];
  department?: string | null;
  academicLevel?: string | null;
  phone?: string | null;
  email?: string | null;
  isCurrentUser?: boolean;
  note?: string | null;
}

type Variant = "leadership" | "compact" | "grid";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function Avatar({ member, size }: { member: MemberProfileCardData; size: "sm" | "md" | "lg" }) {
  const classes = {
    sm: "h-10 w-10 rounded-lg text-xs",
    md: "h-12 w-12 rounded-xl text-sm",
    lg: "h-16 w-16 rounded-xl text-lg",
  }[size];
  if (member.photoUrl) {
    return <Image src={member.photoUrl} alt={`${member.name} portrait`} width={128} height={128} unoptimized className={`${classes} shrink-0 object-cover ring-1 ring-[var(--profile-ring)]`} />;
  }
  return (
    <span className={`${classes} grid shrink-0 place-items-center bg-[var(--profile-avatar-bg)] font-display font-extrabold text-[var(--profile-avatar-text)]`}>
      {initials(member.name)}
    </span>
  );
}

function Meta({ member }: { member: MemberProfileCardData }) {
  const details = [member.department, member.academicLevel ? `${member.academicLevel}L` : null].filter(Boolean);
  if (details.length === 0) return null;
  return <p className="text-[11px] leading-5 text-[var(--profile-muted)]">{details.join(" · ")}</p>;
}

function RoleLine({ roles }: { roles?: string[] }) {
  if (!roles?.length) return null;
  return <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--profile-accent)]">{roles.join(" · ")}</p>;
}

function YouBadge() {
  return <span className="rounded bg-[var(--profile-accent-soft)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--profile-accent)]">You</span>;
}

export function MemberProfileCard({
  member,
  variant = "grid",
}: {
  member: MemberProfileCardData;
  variant?: Variant;
}) {
  const root = "profile-card relative rounded-xl border border-[var(--profile-border)] bg-[var(--profile-surface)]";

  if (variant === "compact") {
    return (
      <article className={`${root} flex items-center gap-3 px-3 py-2.5`} data-profile-card="compact">
        <Avatar member={member} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-[13px] font-semibold text-[var(--profile-text)]">{member.name}</p>
            {member.isCurrentUser ? <YouBadge /> : null}
          </div>
          <Meta member={member} />
        </div>
        {member.roles?.length ? (
          <span className="shrink-0 rounded-md bg-[var(--profile-muted-bg)] px-2 py-1 text-[10px] font-semibold text-[var(--profile-muted)]">{member.roles[0]}</span>
        ) : null}
      </article>
    );
  }

  if (variant === "leadership") {
    return (
      <article className={`${root} flex flex-col p-4`} data-profile-card="leadership">
        <div className="flex items-start gap-3">
          <Avatar member={member} size="lg" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[15px] font-semibold leading-5 text-[var(--profile-text)]">{member.name}</h3>
            <div className="mt-1"><RoleLine roles={member.roles} /></div>
            <div className="mt-1"><Meta member={member} /></div>
          </div>
        </div>
        {(member.phone || member.email) ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--profile-border)] pt-3">
            {member.phone ? (
              <a href={`tel:${member.phone.replace(/[^\d+]/g, "")}`} className="profile-contact" aria-label={`Call ${member.name}`} title={`Call ${member.phone}`}>
                <Icon name="user" className="h-3.5 w-3.5" />
                <span>Call</span>
              </a>
            ) : null}
            {member.email ? (
              <a href={`mailto:${member.email}`} className="profile-contact" aria-label={`Email ${member.name}`} title={member.email}>
                <Icon name="mail" className="h-3.5 w-3.5" />
                <span>Email</span>
              </a>
            ) : null}
          </div>
        ) : (
          <p className="mt-3 border-t border-[var(--profile-border)] pt-3 text-[10px] text-[var(--profile-muted)]">Contact through the campus office.</p>
        )}
      </article>
    );
  }

  return (
    <article className={`${root} p-3`} data-profile-card="grid">
      <div className="flex items-start gap-3">
        <Avatar member={member} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-[13px] font-semibold text-[var(--profile-text)]">{member.name}</p>
            {member.isCurrentUser ? <YouBadge /> : null}
          </div>
          <div className="mt-0.5"><RoleLine roles={member.roles} /></div>
          <Meta member={member} />
          {member.note ? <p className="mt-1 text-[10px] text-[var(--profile-muted)]">{member.note}</p> : null}
        </div>
      </div>
    </article>
  );
}
