import type { ReactNode } from "react";
import Link from "next/link";
import { ProfileImage } from "@/components/media/ProfileImage";

export interface PersonRowData {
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

function Avatar({ member }: { member: PersonRowData }) {
  return (
    <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-[var(--app-border)]">
      <ProfileImage name={member.name} src={member.photoUrl} fit="cover" position="center 24%" sizes="32px" />
    </span>
  );
}

export function PersonRow({
  member,
  variant = "directory",
  actions,
  href,
}: {
  member: PersonRowData;
  variant?: "directory" | "leadership";
  actions?: ReactNode;
  href?: string;
}) {
  const meta = [member.department, member.academicLevel ? `${member.academicLevel}L` : null].filter(Boolean).join(" · ");
  const body = (
    <>
      <Avatar member={member} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <p className="truncate text-[13px] font-semibold text-[var(--app-text)]">{member.name}</p>
          {member.isCurrentUser ? (
            <span className="rounded bg-[var(--app-brand-soft)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--app-brand-text)]">You</span>
          ) : null}
          {member.roles?.slice(0, 2).map((role) => (
            <span key={role} className="rounded bg-[var(--app-surface-muted)] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[var(--app-text-muted)]">{role}</span>
          ))}
        </div>
        {meta ? <p className="mt-0.5 truncate text-[11px] text-[var(--app-text-muted)]">{meta}</p> : null}
        {member.note ? <p className="mt-0.5 truncate text-[10px] text-[var(--app-text-subtle)]">{member.note}</p> : null}
      </div>
    </>
  );
  return (
    <article className={`flex items-center gap-2.5 border-b border-[var(--app-border)] px-3 last:border-b-0 ${variant === "leadership" ? "py-2.5" : "py-2"}`} data-person-row={variant}>
      {href ? (
        <Link href={href} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-sm hover:text-[var(--app-link)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)]">
          {body}
        </Link>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-2.5">{body}</div>
      )}
      {actions ? <div className="flex shrink-0 items-center gap-0.5">{actions}</div> : null}
    </article>
  );
}
