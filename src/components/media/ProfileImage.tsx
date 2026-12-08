"use client";

import Image from "next/image";
import { useState } from "react";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function ProfileImage({
  name,
  src,
  className = "",
  sizes = "(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw",
  priority = false,
}: {
  name: string;
  src?: string | null;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`grid place-items-center bg-[var(--app-brand-soft)] font-display font-extrabold text-[var(--app-brand-text)] ${className}`} role="img" aria-label={`${name} profile placeholder`}>
        <span aria-hidden>{initials(name)}</span>
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={`${name} portrait`}
      fill
      unoptimized
      priority={priority}
      sizes={sizes}
      className={`object-cover object-top ${className}`}
      onError={() => setFailed(true)}
    />
  );
}
