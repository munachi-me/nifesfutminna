"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/dashboard/Icon";
import type { BirthdayCelebration } from "@/modules/birthdays/birthday-celebration.service";

export function BirthdayFlyerPreview({
  celebration,
  open,
  onClose,
  eyebrow = "A NIFES celebration",
  title,
  note,
  share = false,
}: {
  celebration: BirthdayCelebration;
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title?: string;
  note?: string;
  share?: boolean;
}) {
  const [imageState, setImageState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [sharing, setSharing] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const imageUrl = `${celebration.previewUrl}${celebration.previewUrl.includes("?") ? "&" : "?"}v=${attempt}`;
  const shareUrl =
    celebration.shareUrl ??
    (celebration.publicHref && typeof window !== "undefined" ? `${window.location.origin}${celebration.publicHref}` : null);
  const heading = title ?? `Happy Birthday, ${celebration.name}!`;

  const retry = useCallback(() => {
    setImageState("loading");
    setAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!open) return;
    setImageState("loading");
    setAttempt(0);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, celebration.occurrenceId, onClose]);

  async function nativeShare() {
    if (sharing) return;
    setSharing(true);
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        const response = await fetch(celebration.jpgDownloadUrl);
        if (response.ok) {
          const blob = await response.blob();
          const file = new File([blob], `NIFES-Birthday-${celebration.year}.jpg`, { type: "image/jpeg" });
          if (!navigator.canShare || navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: heading,
              text: "Celebrating with NIFES FUTMinna.",
              ...(shareUrl ? { url: shareUrl } : {}),
            });
            return;
          }
        }
        await navigator.share({
          title: heading,
          text: "Celebrating with NIFES FUTMinna.",
          ...(shareUrl ? { url: shareUrl } : {}),
        });
      } else {
        window.open(
          `https://wa.me/?text=${encodeURIComponent(`${heading} ${shareUrl ?? ""}`)}`,
          "_blank",
          "noopener,noreferrer",
        );
      }
    } catch {
      // The native share sheet may be cancelled. The explicit downloads remain.
    } finally {
      setSharing(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-[#020817]/80 p-0 backdrop-blur-md sm:items-center sm:p-6"
      data-birthday-preview
    >
      <button type="button" aria-label="Close flyer preview" onClick={onClose} className="absolute inset-0 cursor-default" />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="birthday-preview-title"
        className="relative flex max-h-[100dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[1.75rem] border border-[#d4a72c]/25 bg-[#06142e] text-white shadow-[0_40px_120px_-24px_rgba(0,0,0,0.85)] sm:max-h-[calc(100dvh-3rem)] sm:rounded-[1.75rem]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4a72c]">{eyebrow}</p>
            <h2 id="birthday-preview-title" className="mt-1 text-balance font-display text-xl font-extrabold leading-tight tracking-[-0.02em] sm:text-2xl">
              {heading}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 text-white/70 transition hover:border-[#d4a72c]/60 hover:bg-white/5 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4a72c]"
            aria-label="Close flyer preview"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="relative flex min-h-[20rem] items-center justify-center bg-[#030b1b] p-3 sm:min-h-[28rem] sm:p-6">
            {imageState === "loading" ? (
              <div className="absolute inset-0 grid place-items-center p-6 text-center">
                <div>
                  <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[#d4a72c]/25 border-t-[#d4a72c]" />
                  <p className="mt-4 text-sm font-semibold text-white">Preparing your flyer…</p>
                  <p className="mt-1 text-xs text-white/55">This only takes a moment.</p>
                </div>
              </div>
            ) : null}
            {imageState === "error" ? (
              <div className="absolute inset-0 grid place-items-center p-6 text-center">
                <div className="max-w-sm">
                  <p className="font-display text-xl font-extrabold text-white">The flyer is not ready yet.</p>
                  <p className="mt-2 text-xs leading-5 text-white/60">
                    {celebration.templateMessage ??
                      "We could not load the artwork. Check your connection and try again, or come back shortly."}
                  </p>
                  <button type="button" onClick={retry} className="mt-4 rounded-full bg-[#d4a72c] px-4 py-2 text-xs font-bold text-[#06142e] transition hover:bg-[#f0c75e]">
                    Try again
                  </button>
                </div>
              </div>
            ) : null}
            <Image
              src={imageUrl}
              alt={`Official NIFES FUTMinna birthday flyer for ${celebration.name}`}
              width={1080}
              height={1350}
              unoptimized
              sizes="(min-width: 1024px) 640px, 92vw"
              className={`mx-auto h-auto max-h-[62dvh] w-auto max-w-full rounded-xl object-contain shadow-[0_24px_70px_-20px_rgba(0,0,0,0.9)] transition-opacity duration-300 ${
                imageState === "ready" ? "opacity-100" : "opacity-0"
              }`}
              onLoad={() => setImageState("ready")}
              onError={() => setImageState("error")}
            />
          </div>

          <aside className="flex flex-col gap-4 border-t border-white/10 px-5 py-5 lg:border-l lg:border-t-0">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#d4a72c]">The celebration</p>
              <p className="mt-2 text-sm leading-6 text-white/70">
                A portrait flyer made for {celebration.firstName}. Share it with the fellowship or keep it as a reminder of today.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[celebration.campusName, celebration.familyName, celebration.designation].filter(Boolean).map((item) => (
                <span key={item} className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold text-white/75">
                  {item}
                </span>
              ))}
            </div>

            <div className="grid gap-2">
              <a href={celebration.pngDownloadUrl} download className="inline-flex items-center justify-center gap-2 rounded-full bg-[#d4a72c] px-4 py-2.5 text-xs font-bold text-[#06142e] transition hover:bg-[#f0c75e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4a72c]">
                <Icon name="download" className="h-4 w-4" /> Download PNG
              </a>
              <a href={celebration.jpgDownloadUrl} download className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-xs font-bold text-white transition hover:border-[#d4a72c]/60 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4a72c]">
                <Icon name="download" className="h-4 w-4" /> Download JPG
              </a>
              {share ? (
                <button type="button" onClick={nativeShare} disabled={sharing} className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-xs font-bold text-white transition hover:border-[#d4a72c]/60 hover:bg-white/5 disabled:opacity-60">
                  <Icon name="whatsapp" className="h-4 w-4" /> {sharing ? "Opening…" : "Share flyer"}
                </button>
              ) : null}
            </div>

            {celebration.publicHref ? (
              <a href={celebration.publicHref} className="text-xs font-semibold text-[#d4a72c] underline-offset-4 hover:underline">
                Open public birthday page
              </a>
            ) : null}

            <p className="mt-auto border-t border-white/10 pt-3 text-[10px] leading-4 text-white/45">
              {note ?? "The flyer uses only the name, photograph, birthday day and month, family name and birthday message."}
            </p>
          </aside>
        </div>
      </section>
    </div>
  );
}
