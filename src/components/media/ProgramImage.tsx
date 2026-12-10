"use client";

import Image from "next/image";
import { useState } from "react";
import type { ImageFit } from "@/lib/images/presentation";
import { imageFitClass } from "@/lib/images/presentation";

export function ProgramImage({
  title,
  src,
  className = "",
  sizes = "(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw",
  priority = false,
  fit = "cover",
  position = "center",
}: {
  title: string;
  src?: string | null;
  className?: string;
  sizes?: string;
  priority?: boolean;
  fit?: ImageFit;
  position?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`grid h-full w-full place-items-center bg-[#ece4d6] text-[#6c6570] ${className}`} role="img" aria-label={`${title} image placeholder`}>
        <div className="text-center">
          <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto h-8 w-8">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M16 3v4M8 3v4M3 11h18" />
          </svg>
          <p className="mt-2 text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#8b8490]">NIFES FUTMinna</p>
        </div>
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={`${title} event image`}
      fill
      unoptimized
      priority={priority}
      sizes={sizes}
      className={`${imageFitClass(fit)} ${className}`}
      style={{ objectPosition: position }}
      onError={() => setFailed(true)}
    />
  );
}
