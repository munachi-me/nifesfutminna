"use client";

import Image from "next/image";
import { useState } from "react";
import { Icon } from "@/components/dashboard/Icon";
import type { ImageFit } from "@/lib/images/presentation";
import { imageFitClass } from "@/lib/images/presentation";
import { formatBytes } from "@/lib/format";

export interface AttachmentFile {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  visibility?: string;
}

type Tone = "app" | "public";
type Variant = "card" | "full" | "compact";

const TONES = {
  app: {
    card: "border-[var(--app-border)] bg-[var(--app-surface-muted)] text-[var(--app-text)]",
    muted: "text-[var(--app-text-muted)]",
    link: "text-[var(--app-link)] hover:bg-[var(--app-surface-strong)]",
    doc: "border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-muted)]",
    badge: "bg-[var(--app-text)] text-[var(--app-surface)]",
  },
  public: {
    card: "border-[#111016]/15 bg-[#ece4d6] text-[#111016]",
    muted: "text-[#6c6570]",
    link: "text-[#c2186f] hover:bg-[#f7dce9]",
    doc: "border-[#111016]/15 bg-[#faf7f0] hover:bg-[#f3ece0]",
    badge: "bg-[#111016] text-white",
  },
} as const;

function isImage(file: AttachmentFile): boolean {
  return file.mimeType.startsWith("image/");
}

export function AttachmentGallery({
  files,
  variant = "full",
  tone = "app",
  emptyMessage,
  imageFit,
}: {
  files: AttachmentFile[];
  variant?: Variant;
  tone?: Tone;
  emptyMessage?: string;
  imageFit?: ImageFit;
}) {
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const images = files.filter((file) => isImage(file) && !failed.has(file.id));
  const documents = files.filter((file) => !isImage(file));
  const styles = TONES[tone];
  const fit = imageFit ?? (variant === "full" ? "contain" : "cover");

  if (files.length === 0) {
    return emptyMessage ? <p className={`text-xs ${styles.muted}`}>{emptyMessage}</p> : null;
  }

  if (variant === "compact") {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {images.slice(0, 3).map((file) => (
          <a key={file.id} href={`/api/files/${file.id}`} target="_blank" rel="noreferrer" aria-label={`Open image ${file.originalName}`} title={file.originalName} className={`relative h-9 w-9 overflow-hidden rounded-md border ${styles.card}`}>
            <Image src={`/api/files/${file.id}`} alt="" width={72} height={72} unoptimized className={`h-full w-full ${imageFitClass(fit)}`} onError={() => setFailed((current) => new Set(current).add(file.id))} />
          </a>
        ))}
        {images.length > 3 ? <span className={`grid h-9 min-w-9 place-items-center rounded-md px-1.5 text-[10px] font-bold ${styles.badge}`}>+{images.length - 3}</span> : null}
        {documents.slice(0, 2).map((file) => (
          <a key={file.id} href={`/api/files/${file.id}`} target="_blank" rel="noreferrer" aria-label={`Open document ${file.originalName}`} title={file.originalName} className={`grid h-9 w-9 place-items-center rounded-md border ${styles.card} ${styles.link}`}>
            <Icon name="file" className="h-4 w-4" />
          </a>
        ))}
        {documents.length > 2 ? <span className={`text-[10px] font-semibold ${styles.muted}`}>+{documents.length - 2} files</span> : null}
      </div>
    );
  }

  const hero = variant === "card" ? images[0] : undefined;
  const galleryImages = variant === "card" ? images.slice(1) : images;

  return (
    <div className="space-y-2">
      {hero ? (
        <a href={`/api/files/${hero.id}`} target="_blank" rel="noreferrer" className={`group relative block aspect-[16/9] overflow-hidden rounded-lg border ${styles.card}`} aria-label={`Open image ${hero.originalName}`}>
          <Image src={`/api/files/${hero.id}`} alt={hero.originalName} width={960} height={540} unoptimized className={`h-full w-full ${imageFitClass(fit)} transition duration-300 group-hover:scale-[1.015]`} onError={() => setFailed((current) => new Set(current).add(hero.id))} />
          {images.length > 1 ? <span className={`absolute bottom-2 right-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${styles.badge}`}>{images.length} images</span> : null}
        </a>
      ) : null}

      {galleryImages.length ? (
        <div className={`grid gap-2 ${variant === "card" ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-3"}`}>
          {galleryImages.map((file) => (
            <a key={file.id} href={`/api/files/${file.id}`} target="_blank" rel="noreferrer" className={`group relative overflow-hidden rounded-md border ${styles.card} ${variant === "card" ? "aspect-square" : "aspect-[4/3]"}`} aria-label={`Open image ${file.originalName}`}>
              <Image src={`/api/files/${file.id}`} alt={file.originalName} width={640} height={480} unoptimized className={`h-full w-full ${imageFitClass(fit)} transition duration-300 group-hover:scale-[1.02]`} onError={() => setFailed((current) => new Set(current).add(file.id))} />
            </a>
          ))}
        </div>
      ) : null}

      {documents.length ? (
        <ul className="space-y-1.5">
          {documents.map((file) => (
            <li key={file.id}>
              <a href={`/api/files/${file.id}`} target="_blank" rel="noreferrer" className={`flex items-center gap-2.5 rounded-md border px-2.5 py-2 transition ${styles.doc}`}>
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded ${styles.card}`}><Icon name="file" className="h-4 w-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold">{file.originalName}</span>
                  <span className={`block text-[10px] ${styles.muted}`}>{file.mimeType === "application/pdf" ? "PDF" : "Document"} · {formatBytes(file.sizeBytes)}</span>
                </span>
                <Icon name="external" className={`h-3.5 w-3.5 shrink-0 ${styles.muted}`} />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
