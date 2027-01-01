"use client";

import Image from "next/image";
import { useState } from "react";
import { Icon } from "@/components/dashboard/Icon";
import { ProfileImage } from "@/components/media/ProfileImage";
import type { BirthdayCelebration } from "@/modules/birthdays/birthday-celebration.service";
import { BirthdayFlyerPreview } from "./BirthdayFlyerPreview";

function BannerArt({ accent }: { accent: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <defs>
        <radialGradient id="birthday-banner-blue" cx="78%" cy="18%" r="62%">
          <stop offset="0" stopColor="#2a58a8" stopOpacity=".42" />
          <stop offset="1" stopColor="#2a58a8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="birthday-banner-gold" cx="12%" cy="90%" r="48%">
          <stop offset="0" stopColor={accent} stopOpacity=".16" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1280" height="720" fill="#06142e" />
      <rect width="1280" height="720" fill="url(#birthday-banner-blue)" />
      <rect width="1280" height="720" fill="url(#birthday-banner-gold)" />
      <path d="M-120 220 C 200 40, 430 90, 660 300" fill="none" stroke="#2a58a8" strokeOpacity=".34" strokeWidth="2" />
      <path d="M-80 320 C 250 120, 520 160, 800 380" fill="none" stroke="#ffffff" strokeOpacity=".09" strokeWidth="1.5" />
      <path d="M1360 520 C 1000 680, 720 610, 460 400" fill="none" stroke={accent} strokeOpacity=".22" strokeWidth="2" />
      <circle cx="1120" cy="90" r="240" fill="none" stroke={accent} strokeOpacity=".18" strokeWidth="2" />
      <circle cx="1120" cy="90" r="176" fill="none" stroke="#ffffff" strokeOpacity=".07" strokeWidth="1.5" />
      <circle cx="70" cy="650" r="230" fill="none" stroke="#2a58a8" strokeOpacity=".3" strokeWidth="2" />
      <g fill={accent} fillOpacity=".75">
        <circle cx="160" cy="140" r="3" />
        <circle cx="1040" cy="420" r="3" />
        <circle cx="900" cy="610" r="2.5" />
        <rect x="1130" y="360" width="6" height="6" rx="1" transform="rotate(24 1130 360)" />
        <rect x="350" y="590" width="5" height="5" rx="1" transform="rotate(-18 350 590)" />
      </g>
      <g fill="#dbe7ff" fillOpacity=".42">
        <circle cx="220" cy="520" r="2" />
        <circle cx="1190" cy="230" r="2.5" />
        <circle cx="980" cy="80" r="2" />
      </g>
      <path d="M0 710 H1280" stroke="#ffffff" strokeOpacity=".08" strokeWidth="1" />
      <path d="M0 710 H330" stroke={accent} strokeOpacity=".55" strokeWidth="1.5" />
    </svg>
  );
}

export function BirthdayGreeting({ celebration }: { celebration: BirthdayCelebration }) {
  const [previewOpen, setPreviewOpen] = useState(false);

  return (
    <>
      <section
        role="status"
        aria-label={`Happy Birthday, ${celebration.name}!`}
        data-birthday-banner
        className="relative isolate min-h-[20rem] w-full max-w-full min-w-0 overflow-hidden rounded-[1.75rem] border bg-[#06142e] text-white shadow-[0_26px_80px_-40px_rgba(3,11,27,0.95)] sm:min-h-[22rem]"
        style={{ borderColor: `${celebration.accent}66` }}
      >
        <BannerArt accent={celebration.accent} />
        <div className="relative grid w-full min-w-0 gap-5 p-5 sm:grid-cols-[minmax(0,1.16fr)_minmax(0,0.84fr)] sm:items-center sm:p-7 lg:p-9" data-birthday-banner-content>
          <div className="order-2 min-w-0 sm:order-1">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white p-1 shadow-sm">
                <Image src="/nifes-logo.png" alt="" width={28} height={28} className="h-full w-full object-contain" />
              </span>
              <span className="min-w-0">
                <span className="block text-[10px] font-extrabold uppercase tracking-[0.18em] text-white">NIFES FUTMINNA</span>
                <span className="block truncate text-[9px] font-semibold uppercase tracking-[0.12em] text-white/50">{celebration.chapter}</span>
              </span>
            </div>

            <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--birthday-accent)]" style={{ "--birthday-accent": celebration.accent } as React.CSSProperties}>
              A fellowship celebration
            </p>
            <h2 className="mt-1.5 max-w-2xl break-words font-display text-[1.9rem] font-extrabold leading-[1.02] tracking-[-0.045em] text-white [overflow-wrap:anywhere] sm:text-3xl lg:text-[2.5rem]">
              Happy Birthday, {celebration.firstName}!
            </h2>
            <p className="mt-2 max-w-xl break-words text-xs leading-5 text-white/70 [overflow-wrap:anywhere] sm:text-sm sm:leading-6">
              {celebration.message}
            </p>

            {celebration.templateAvailable ? (
              <div className="mt-4 flex min-w-0 max-w-full flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="inline-flex max-w-full items-center justify-center gap-2 rounded-full bg-[var(--birthday-accent)] px-4 py-2.5 text-xs font-extrabold text-[#06142e] shadow-[0_10px_30px_-14px_rgba(212,167,44,0.8)] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  style={{ "--birthday-accent": celebration.accent } as React.CSSProperties}
                >
                  <Icon name="image" className="h-4 w-4" /> View Flyer
                </button>
                <a
                  href={celebration.pngDownloadUrl}
                  download
                  className="inline-flex max-w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-white/[0.04] px-4 py-2.5 text-xs font-bold text-white transition hover:border-[var(--birthday-accent)] hover:bg-white/[0.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  style={{ "--birthday-accent": celebration.accent } as React.CSSProperties}
                >
                  <Icon name="download" className="h-4 w-4" /> Download Flyer
                </a>
              </div>
            ) : (
              <p className="mt-4 rounded-2xl border border-white/15 bg-white/[0.05] px-4 py-3 text-xs leading-5 text-white/70">
                {celebration.templateMessage ?? "Birthday flyers are temporarily unavailable."}
              </p>
            )}

            <p className="mt-3 truncate text-[10px] font-medium text-white/40" title={[celebration.campusName, celebration.familyName, celebration.unitNames.join(" · ")].filter(Boolean).join("  •  ")}>
              {[celebration.campusName, celebration.familyName, celebration.unitNames.join(" · ")].filter(Boolean).join("  •  ")}
            </p>
          </div>

          <div className="order-1 flex min-w-0 max-w-full justify-center sm:order-2 sm:justify-end">
            <div className="relative aspect-square w-36 max-w-full shrink-0 sm:w-44 lg:w-56">
              <span className="absolute -inset-3 rounded-full border" style={{ borderColor: `${celebration.accent}59` }} />
              <span className="absolute -bottom-2 -right-2 h-full w-full rounded-full bg-[#173a78]" aria-hidden />
              <span className="absolute inset-0 overflow-hidden rounded-full border-[5px] border-[var(--birthday-accent)] bg-[#173a78] shadow-[0_24px_50px_-18px_rgba(0,0,0,0.8)]" style={{ "--birthday-accent": celebration.accent } as React.CSSProperties}>
                <ProfileImage
                  name={celebration.name}
                  src={celebration.photoUrl}
                  fit="cover"
                  position="center 20%"
                  sizes="(min-width: 1024px) 224px, (min-width: 640px) 176px, 144px"
                  priority
                />
              </span>
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--birthday-accent)] px-3 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#06142e] shadow-sm" style={{ "--birthday-accent": celebration.accent } as React.CSSProperties}>
                Celebrating you
              </span>
            </div>
          </div>
        </div>
      </section>

      <BirthdayFlyerPreview
        celebration={celebration}
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
      />
    </>
  );
}
