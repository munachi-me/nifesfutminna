"use client";

import { useState } from "react";
import { Icon } from "@/components/dashboard/Icon";

export function BirthdayShareActions({
  name,
  year,
  shareUrl,
  downloadUrl,
  pngDownloadUrl,
  fileName,
  pngFileName,
}: {
  name: string;
  year: number;
  shareUrl: string;
  downloadUrl: string;
  pngDownloadUrl?: string;
  fileName: string;
  pngFileName?: string;
}) {
  const [sharing, setSharing] = useState(false);
  const text = `Happy Birthday, ${name}! Celebrating with NIFES FUTMinna in ${year}.`;

  async function nativeShare() {
    if (sharing) return;
    setSharing(true);
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        const response = await fetch(downloadUrl);
        if (response.ok) {
          const blob = await response.blob();
          const file = new File([blob], fileName, { type: "image/jpeg" });
          if (!navigator.canShare || navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: `Happy Birthday, ${name}!`, text, url: shareUrl });
            return;
          }
        }
        await navigator.share({ title: `Happy Birthday, ${name}!`, text, url: shareUrl });
      } else {
        window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${shareUrl}`)}`, "_blank", "noopener,noreferrer");
      }
    } catch {
      // Native share was cancelled or is unavailable; the explicit actions remain.
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <a href={downloadUrl} download={fileName} className="public-btn public-btn-dark">
        <Icon name="download" className="mr-2 h-4 w-4" /> Download JPG
      </a>
      {pngDownloadUrl ? (
        <a href={pngDownloadUrl} download={pngFileName ?? fileName.replace(/\.jpe?g$/i, ".png")} className="public-btn border border-[#111016]/20 bg-white text-[#111016]">
          <Icon name="download" className="mr-2 h-4 w-4" /> Download PNG
        </a>
      ) : null}
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${text} ${shareUrl}`)}`}
        target="_blank"
        rel="noreferrer noopener"
        className="public-btn border border-[#111016]/20 bg-white text-[#111016]"
      >
        <Icon name="whatsapp" className="mr-2 h-4 w-4" /> WhatsApp
      </a>
      <button type="button" onClick={nativeShare} disabled={sharing} className="public-btn border border-[#111016]/20 bg-transparent text-[#111016]">
        <Icon name="external" className="mr-2 h-4 w-4" /> {sharing ? "Opening…" : "Share"}
      </button>
    </div>
  );
}
