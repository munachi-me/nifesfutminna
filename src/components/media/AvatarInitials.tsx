import type { CSSProperties } from "react";

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Shared fallback for every avatar surface. It fills its parent and centers the
 * initials; callers only choose the shape and size.
 */
export function AvatarInitials({
  name,
  className = "",
  label,
  style,
}: {
  name: string;
  className?: string;
  label?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      className={`avatar-initials bg-[var(--app-brand-soft)] font-display font-extrabold text-[var(--app-brand-text)] ${className}`}
      role="img"
      aria-label={label ?? `${name} profile placeholder`}
      style={style}
    >
      <span aria-hidden>{initials(name)}</span>
    </span>
  );
}
