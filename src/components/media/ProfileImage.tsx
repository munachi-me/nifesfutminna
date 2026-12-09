"use client";

import Image from "next/image";
import { useState } from "react";
import type { ImageFit } from "@/lib/images/presentation";
import { imageFitClass } from "@/lib/images/presentation";
import { AvatarInitials } from "./AvatarInitials";

export function ProfileImage({
  name,
  src,
  className = "",
  sizes = "(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw",
  priority = false,
  fit = "cover",
  position = "center 24%",
}: {
  name: string;
  src?: string | null;
  className?: string;
  sizes?: string;
  priority?: boolean;
  fit?: ImageFit;
  position?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <AvatarInitials name={name} className={`h-full w-full ${className}`} />;
  }
  return (
    <Image
      src={src}
      alt={`${name} portrait`}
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
