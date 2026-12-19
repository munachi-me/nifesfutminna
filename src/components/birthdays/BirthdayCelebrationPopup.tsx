"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Icon } from "@/components/dashboard/Icon";
import { dismissBirthdayPopupAction } from "@/app/(member)/actions";
import type { BirthdayCelebration } from "@/modules/birthdays/birthday-celebration.service";

export function BirthdayCelebrationPopup({ celebration }: { celebration: BirthdayCelebration }) {
  const [open, setOpen] = useState(true);
  const [imageFailed, setImageFailed] = useState(false);
  const [sharing, setSharing] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const imageUrl = `/api/birthdays/${celebration.occurrenceId}/flyer`;
  const shareUrl = celebration.shareUrl ?? (celebration.publicHref && typeof window !== "undefined" ? `${window.location.origin}${celebration.publicHref}` : null);

  const close = useCallback(() => {
    setOpen(false);
    void dismissBirthdayPopupAction(celebration.occurrenceId);
  }, [celebration.occurrenceId]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  async function share() {
    if (sharing) return;
    setSharing(true);
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        const response = await fetch(celebration.downloadUrl);
        if (response.ok) {
          const blob = await response.blob();
          const file = new File([blob], `NIFES-Birthday-${celebration.year}.jpg`, { type: "image/jpeg" });
          if (!navigator.canShare || navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: `Happy Birthday, ${celebration.name}!`, text: "Celebrating with NIFES FUTMinna.", ...(shareUrl ? { url: shareUrl } : {}) });
            return;
          }
        }
        await navigator.share({ title: `Happy Birthday, ${celebration.name}!`, text: "Celebrating with NIFES FUTMinna.", ...(shareUrl ? { url: shareUrl } : {}) });
      } else {
        window.open(`https://wa.me/?text=${encodeURIComponent(`Happy Birthday, ${celebration.name}!${shareUrl ? ` ${shareUrl}` : ""}`)}`, "_blank", "noopener,noreferrer");
      }
    } catch {
      // The user may cancel the native share sheet; keep the modal open.
    } finally {
      setSharing(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#0c0b11]/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" data-birthday-popup>
      <button type="button" aria-label="Close birthday celebration" onClick={close} className="absolute inset-0 cursor-default" />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="birthday-popup-title"
        className="relative flex max-h-[calc(100dvh-0.5rem)] w-full max-w-lg flex-col overflow-y-auto rounded-t-[1.75rem] border border-white/10 bg-[var(--app-surface)] shadow-[0_30px_100px_-20px_rgba(0,0,0,0.6)] sm:max-h-[calc(100dvh-2rem)] sm:rounded-[1.75rem]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--app-border)] px-5 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--app-brand-text)]">A NIFES celebration</p>
            <h2 id="birthday-popup-title" className="mt-1 font-display text-xl font-extrabold tracking-[-0.02em] text-[var(--app-text)]">
              Happy Birthday, {celebration.name}!
            </h2>
          </div>
          <button ref={closeRef} type="button" onClick={close} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--app-border)] text-[var(--app-text-muted)] transition hover:bg-[var(--app-surface-muted)]" aria-label="Close birthday celebration">
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        <div className="bg-[#0c0b11] p-3">
          {imageFailed ? (
            <div className="grid min-h-64 place-items-center rounded-xl border border-white/10 px-6 py-10 text-center">
              <div>
                <p className="font-display text-xl font-bold text-white">Your flyer is being prepared.</p>
                <p className="mt-2 text-xs leading-5 text-white/60">Open your birthdays page to retry the flyer.</p>
              </div>
            </div>
          ) : (
            <Image
              src={imageUrl}
              alt={`NIFES birthday flyer for ${celebration.name}`}
              width={1080}
              height={1350}
              unoptimized
              className="mx-auto h-auto max-h-[48dvh] w-auto max-w-full rounded-xl object-contain"
              onError={() => setImageFailed(true)}
            />
          )}
        </div>

        <div className="space-y-3 px-5 py-4">
          <p className="text-xs leading-5 text-[var(--app-text-muted)]">
            The NIFES FUTMinna family celebrates you today. May this new year be filled with grace, strength and joy.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <a href={celebration.downloadUrl} download className="btn-primary justify-center">
              <Icon name="download" className="mr-1.5 h-4 w-4" /> Download JPG
            </a>
            <button type="button" onClick={share} disabled={sharing} className="btn-secondary justify-center">
              <Icon name="whatsapp" className="mr-1.5 h-4 w-4" /> {sharing ? "Opening…" : "Share flyer"}
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--app-text-subtle)]">
            {celebration.publicHref ? (
              <a href={celebration.publicHref} className="font-semibold text-[var(--app-link)] hover:underline">Open public birthday page</a>
            ) : (
              <span>Your flyer is private to your account.</span>
            )}
            <span>Shown once for this birthday</span>
          </div>
        </div>
      </section>
    </div>
  );
}
