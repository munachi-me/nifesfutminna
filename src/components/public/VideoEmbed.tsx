"use client";

import Image from "next/image";
import { useState } from "react";
import { PublicLoader } from "./PublicLoader";

export function VideoEmbed({
  title,
  embed,
  href,
  thumbnail,
}: {
  title: string;
  embed: string;
  href: string;
  thumbnail: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="overflow-hidden rounded-xl bg-black">
      <div className="relative aspect-video">
        {playing ? (
          <>
            {!loaded ? (
              <span className="absolute inset-0 z-10 grid place-items-center bg-[#111016]">
                <PublicLoader label="Loading video" tone="dark" />
              </span>
            ) : null}
            <iframe
              src={`${embed}?autoplay=1`}
              title={title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              onLoad={() => setLoaded(true)}
              className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
            />
          </>
        ) : (
          <button type="button" onClick={() => { setLoaded(false); setPlaying(true); }} className="group absolute inset-0 h-full w-full" aria-label={`Play ${title}`}>
            <Image src={thumbnail} alt="" fill sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover" />
            <span className="absolute inset-0 bg-black/25 transition group-hover:bg-black/15" />
            <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#e91e8c] text-white shadow-xl transition group-hover:scale-105">
              <svg viewBox="0 0 24 24" className="ml-1 h-6 w-6" fill="currentColor" aria-hidden="true">
                <path d="M8 5.5v13l11-6.5-11-6.5Z" />
              </svg>
            </span>
          </button>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="text-xs font-bold text-white sm:text-sm">{title}</p>
        <a
          href={href}
          target="_blank"
          rel="noreferrer noopener"
          className="shrink-0 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#ff9bce] hover:text-white"
        >
          YouTube ↗
        </a>
      </div>
    </div>
  );
}
