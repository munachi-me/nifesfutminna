"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { FellowshipPhoto } from "@/content/media";
import { photoDateLabel } from "./FellowshipMedia";
import { PublicReveal } from "./PublicReveal";

const SPANS = [
  "col-span-2 row-span-2",
  "col-span-2 row-span-1",
  "col-span-1 row-span-1",
  "col-span-1 row-span-1",
  "col-span-2 row-span-2",
  "col-span-1 row-span-1",
  "col-span-1 row-span-1",
  "col-span-2 row-span-1",
] as const;

export function GalleryBento({ photos }: { photos: FellowshipPhoto[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const active = selected === null ? null : photos[selected];

  useEffect(() => {
    if (selected === null) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSelected(null);
      if (event.key === "ArrowRight") setSelected((index) => (index === null ? null : (index + 1) % photos.length));
      if (event.key === "ArrowLeft") setSelected((index) => (index === null ? null : (index - 1 + photos.length) % photos.length));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [photos.length, selected]);

  function markFailed(key: string) {
    setFailed((current) => new Set(current).add(key));
  }

  return (
    <>
      <div className="mt-8 grid auto-rows-[8rem] grid-cols-2 gap-2.5 sm:auto-rows-[10rem] sm:gap-3 md:grid-cols-4 lg:auto-rows-[12rem]">
        {photos.map((photo, index) => {
          const isFailed = failed.has(photo.key);
          return (
            <PublicReveal key={photo.key} delay={(index % 4) * 55} className={`min-w-0 ${SPANS[index % SPANS.length]}`}>
            <figure
              className="group relative h-full overflow-hidden rounded-xl bg-[#111016] sm:rounded-2xl"
            >
              <button
                type="button"
                onClick={() => setSelected(index)}
                className="absolute inset-0 h-full w-full cursor-pointer text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c2186f]"
                aria-label={`Open image: ${photo.caption}`}
              >
                {isFailed ? (
                  <span className="grid h-full w-full place-items-center bg-[#2b2830] p-4 text-center text-xs font-semibold text-white/70">
                    Image unavailable
                  </span>
                ) : (
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    fill
                    priority={index < 3}
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="h-full w-full object-cover object-center transition duration-700 group-hover:scale-[1.03]"
                    onError={() => markFailed(photo.key)}
                  />
                )}
                <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 p-2.5 sm:p-4">
                  <span className="block text-[8px] font-extrabold uppercase tracking-[0.16em] text-[#ff9bce] sm:text-[9px]">{photo.category}</span>
                  <span className="mt-0.5 block max-w-[24rem] text-[11px] font-bold leading-4 text-white sm:text-xs sm:leading-5">{photo.caption}</span>
                </span>
              </button>
            </figure>
            </PublicReveal>
          );
        })}
      </div>

      {active ? (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gallery-lightbox-caption"
          onClick={() => setSelected(null)}
        >
          <div className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-[#111016] text-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex max-h-[62dvh] w-full items-center justify-center bg-black p-2">
              <Image
                src={active.src}
                alt={active.alt}
                width={active.width}
                height={active.height}
                sizes="100vw"
                className="h-auto max-h-[60dvh] w-auto max-w-full object-contain"
              />
            </div>
            <div className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-end sm:justify-between sm:p-4">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ff9bce]">{active.category}</p>
                <p id="gallery-lightbox-caption" className="mt-0.5 break-words font-display text-base font-extrabold leading-tight sm:text-lg">{active.caption}</p>
                <a href={active.sourceUrl} target="_blank" rel="noreferrer noopener" className="mt-1.5 inline-block text-[9px] font-semibold uppercase tracking-[0.1em] text-white/60 hover:text-white sm:text-[10px]">
                  {active.credit} · {active.platform} · {photoDateLabel(active.publishedAt)} ↗
                </a>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" onClick={() => setSelected(((selected ?? 0) - 1 + photos.length) % photos.length)} className="grid h-10 w-10 place-items-center rounded-full border border-white/20 text-lg hover:bg-white/10" aria-label="Previous image">‹</button>
                <button type="button" onClick={() => setSelected(((selected ?? 0) + 1) % photos.length)} className="grid h-10 w-10 place-items-center rounded-full border border-white/20 text-lg hover:bg-white/10" aria-label="Next image">›</button>
                <button type="button" onClick={() => setSelected(null)} autoFocus className="grid h-10 w-10 place-items-center rounded-full border border-white/20 text-lg hover:bg-white/10" aria-label="Close image viewer">×</button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
