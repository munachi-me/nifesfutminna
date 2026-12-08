"use client";

import Image from "next/image";
import { useState } from "react";
import { AvatarInitials } from "./AvatarInitials";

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
      className={`object-cover object-top ${className}`}
      onError={() => setFailed(true)}
    />
  );
}
