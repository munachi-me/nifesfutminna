import { SOCIALS } from "@/content/site";

const ICONS: Record<string, React.ReactNode> = {
  facebook: (
    <path d="M14 8.5h2.5V5.5H14c-2.2 0-4 1.8-4 4v1.5H8v3h2V21h3v-7h2.4l.6-3H13V9.5c0-.6.4-1 1-1Z" />
  ),
  instagram: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="5" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="17.2" cy="6.8" r="1.1" />
    </>
  ),
  x: (
    <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.22-6.82-5.96 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
  ),
  tiktok: (
    <path d="M14.6 3h3a5.6 5.6 0 0 0 4 4v3.1a8.7 8.7 0 0 1-4-1.2v5.6a6.5 6.5 0 1 1-6.5-6.5c.3 0 .7 0 1 .1v3.2a3.3 3.3 0 1 0 2.3 3.2V3Z" />
  ),
  youtube: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M10.4 9.4v5.2l4.4-2.6-4.4-2.6Z" />
    </>
  ),
  audiomack: (
    <>
      <rect x="4" y="9" width="2.2" height="6" rx="1.1" />
      <rect x="8" y="6" width="2.2" height="12" rx="1.1" />
      <rect x="12" y="8" width="2.2" height="8" rx="1.1" />
      <rect x="16" y="4" width="2.2" height="16" rx="1.1" />
      <rect x="20" y="10" width="1.6" height="4" rx="0.8" />
    </>
  ),
  spotify: (
    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.6 14.4a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.11-10.55-1.16a.75.75 0 1 1-.33-1.46c4.56-1.04 8.49-.6 11.65 1.34.35.22.46.67.26 1.03Zm1.23-2.74a.94.94 0 0 1-1.29.31c-3.23-1.98-8.15-2.56-11.97-1.4a.94.94 0 1 1-.55-1.8c4.37-1.33 9.79-.68 13.5 1.6.44.27.58.85.31 1.29Zm.11-2.85C14.2 8.5 8.1 8.3 4.43 9.42a1.13 1.13 0 1 1-.66-2.16c4.22-1.28 10.97-1.04 15.28 1.52a1.13 1.13 0 0 1-1.16 1.94Z" />
  ),
};

export function SocialIcon({ platform, className = "h-5 w-5" }: { platform: string; className?: string }) {
  const icon = ICONS[platform.toLowerCase()];
  if (!icon) return null;
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      {icon}
    </svg>
  );
}

export function SocialLinks({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
      {SOCIALS.map((social) => (
        <a
          key={social.key}
          href={social.href}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={`${social.label} — ${social.handle}`}
          className={
            tone === "light"
              ? "grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/5 text-white transition hover:border-white/40 hover:bg-white/10 sm:h-11 sm:w-11"
              : "grid h-10 w-10 place-items-center rounded-full border border-[#ded6c8] bg-white text-[#17162e] transition hover:border-[#17162e] sm:h-11 sm:w-11"
          }
        >
          <SocialIcon platform={social.key} className="h-4 w-4 sm:h-5 sm:w-5" />
        </a>
      ))}
    </div>
  );
}
