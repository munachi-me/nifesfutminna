import Link from "next/link";
import { MemberAvatar } from "@/components/MemberAvatar";

export function MemberReference({
  href,
  name,
  photoUrl,
  meta,
  size = "xs",
  className = "",
}: {
  href: string;
  name: string;
  photoUrl?: string | null;
  meta?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <Link href={href} className={`group/member flex min-w-0 items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)] ${className}`.trim()}>
      <MemberAvatar name={name} src={photoUrl ?? null} size={size} />
      <span className="min-w-0">
        <span className="block truncate font-semibold text-[var(--app-text)] group-hover/member:text-[var(--app-link)]">{name}</span>
        {meta ? <span className="mt-0.5 block truncate text-[10px] text-[var(--app-text-muted)]">{meta}</span> : null}
      </span>
    </Link>
  );
}
