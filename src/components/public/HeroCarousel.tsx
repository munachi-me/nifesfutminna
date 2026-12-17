"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FellowshipPhoto } from "@/content/media";
import { PhotoCredit } from "./FellowshipMedia";

type HeroSlide = {
  photo: FellowshipPhoto;
  position: string;
};

const AUTOPLAY_MS = 7_000;
const SWIPE_THRESHOLD = 44;

export function HeroCarousel({ slides }: { slides: readonly HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [documentHidden, setDocumentHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const indexRef = useRef(0);
  const touchStartX = useRef<number | null>(null);
  const slide = slides[index]!;
  const paused = hoverPaused || focusPaused || documentHidden || reducedMotion || userPaused;

  const goTo = useCallback((nextIndex: number) => {
    const current = indexRef.current;
    if (nextIndex === current) return;
    indexRef.current = nextIndex;
    setPrevious(current);
    setIndex(nextIndex);
  }, []);

  const move = useCallback(
    (direction: number) => {
      const next = (indexRef.current + direction + slides.length) % slides.length;
      goTo(next);
    },
    [goTo, slides.length],
  );

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const update = () => setDocumentHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    if (previous === null) return;
    const timer = window.setTimeout(() => setPrevious(null), 1_050);
    return () => window.clearTimeout(timer);
  }, [previous]);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const timer = window.setTimeout(() => move(1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [index, move, paused, slides.length]);

  useEffect(() => {
    const next = slides[(index + 1) % slides.length];
    if (!next) return;
    const image = new window.Image();
    image.src = next.photo.src;
  }, [index, slides]);

  function markFailed(key: string) {
    setFailed((current) => new Set(current).add(key));
  }

  function onTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  }

  function onTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    if (touchStartX.current === null) return;
    const end = event.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = end - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < SWIPE_THRESHOLD) return;
    move(delta < 0 ? 1 : -1);
  }

  return (
    <div
      data-hero-carousel
      data-hero-slide-index={index}
      data-hero-slide-key={slide.photo.key}
      data-hero-slide-count={slides.length}
      data-hero-autoplay={paused ? "paused" : "playing"}
      className="group relative isolate min-h-[25rem] overflow-hidden rounded-[1.6rem] bg-[#111016] text-white shadow-[0_30px_80px_-48px_rgba(17,16,22,0.75)] sm:min-h-[31rem] lg:min-h-[37rem]"
      role="region"
      aria-roledescription="carousel"
      aria-label="Moments from NIFES FUTMinna fellowship life"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocusCapture={() => setFocusPaused(true)}
      onBlurCapture={() => setFocusPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="absolute inset-0">
        {previous !== null ? (
          <Image
            key={`previous-${previous}`}
            src={slides[previous]!.photo.src}
            alt=""
            fill
            sizes="(min-width: 1024px) 48vw, 100vw"
            className="h-full w-full object-cover"
            style={{ objectPosition: slides[previous]!.position }}
          />
        ) : null}
        {failed.has(slide.photo.key) ? (
          <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_70%_20%,rgba(233,30,140,0.24),transparent_20rem),linear-gradient(145deg,#17162e,#0c0b11)] px-8 text-center">
            <div>
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-white/20 bg-white/5 font-display text-lg font-extrabold">N</span>
              <p className="mt-4 font-display text-xl font-extrabold tracking-[-0.03em]">NIFES FUTMinna</p>
              <p className="mt-1 text-xs text-white/60">Fellowship life across GK and Bosso.</p>
            </div>
          </div>
        ) : (
          <Image
            key={`active-${index}`}
            src={slide.photo.src}
            alt={slide.photo.alt}
            fill
            priority={index === 0}
            sizes="(min-width: 1024px) 48vw, 100vw"
            className="public-hero-slide h-full w-full object-cover"
            style={{ objectPosition: slide.position }}
            onError={() => markFailed(slide.photo.key)}
          />
        )}
      </div>

      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(8,7,12,0.2)_0%,rgba(8,7,12,0.02)_42%,rgba(8,7,12,0.88)_100%)]" />
      <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/10" />

      <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5 sm:right-4 sm:top-4">
        <button
          type="button"
          onClick={() => move(-1)}
          aria-label="Previous hero image"
          className="grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-black/20 text-white backdrop-blur-md transition hover:border-white/50 hover:bg-black/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-10 sm:w-10"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="m14.5 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => move(1)}
          aria-label="Next hero image"
          className="grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-black/20 text-white backdrop-blur-md transition hover:border-white/50 hover:bg-black/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-10 sm:w-10"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="m9.5 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {!reducedMotion ? (
          <button
            type="button"
            onClick={() => setUserPaused((value) => !value)}
            aria-label={userPaused ? "Play carousel" : "Pause carousel"}
            aria-pressed={userPaused}
            className="grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-black/20 text-white backdrop-blur-md transition hover:border-white/50 hover:bg-black/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-10 sm:w-10"
          >
            {userPaused ? (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                <path d="M8 5.5v13l11-6.5-11-6.5Z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                <path d="M7 5h3.5v14H7V5Zm6.5 0H17v14h-3.5V5Z" />
              </svg>
            )}
          </button>
        ) : null}
      </div>

      <div className="absolute inset-x-0 bottom-0 z-20 p-4 sm:p-5">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-[#ff9bce]">{slide.photo.category}</p>
            <p className="mt-1 max-w-md font-display text-base font-extrabold leading-tight tracking-[-0.03em] text-white sm:text-lg">
              {slide.photo.caption}
            </p>
            <div className="mt-2">
              <PhotoCredit photo={slide.photo} light />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 pb-1" role="group" aria-label="Choose a hero image">
            {slides.map((item, slideIndex) => (
              <button
                key={item.photo.key}
                type="button"
                onClick={() => goTo(slideIndex)}
                aria-label={`Show hero image ${slideIndex + 1} of ${slides.length}: ${item.photo.caption}`}
                aria-current={slideIndex === index ? "true" : undefined}
                className={`public-hero-dot ${slideIndex === index ? "is-active" : ""}`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
