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
  youtube: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M10.4 9.4v5.2l4.4-2.6-4.4-2.6Z" />
    </>
  ),
  tiktok: (
    <path d="M15.8 4c.5 2.2 1.9 3.7 4.2 3.9v3a8.4 8.4 0 0 1-4.1-1.3v6.1a5.7 5.7 0 1 1-5-5.6v3.1a2.7 2.7 0 1 0 2 2.6V4h2.9Z" />
  ),
};

export function SocialLinks({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {SOCIALS.map((social) => (
        <a
          key={social.key}
          href={social.href}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={`${social.label} — ${social.handle}`}
          className={
            tone === "light"
              ? "grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-white/5 text-white transition hover:border-white/40 hover:bg-white/10"
              : "grid h-11 w-11 place-items-center rounded-full border border-[#ded6c8] bg-white text-[#17162e] transition hover:border-[#17162e]"
          }
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
            {ICONS[social.key]}
          </svg>
        </a>
      ))}
    </div>
  );
}
