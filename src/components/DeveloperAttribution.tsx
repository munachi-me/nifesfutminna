import { Icon } from "@/components/dashboard/Icon";

const GITHUB_PROFILE = "https://github.com/munachi-me";

const TONES = {
  app: {
    text: "text-[var(--app-text-subtle)]",
    link: "text-[var(--app-text-muted)] hover:text-[var(--app-text)] focus-visible:ring-[var(--app-accent)]",
  },
  dark: {
    text: "text-[#8f8998]",
    link: "text-[#c9c3d0] hover:text-white focus-visible:ring-[#ff9bce]",
  },
} as const;

export function DeveloperAttribution({ tone = "app" }: { tone?: keyof typeof TONES }) {
  const styles = TONES[tone];

  return (
    <span className={`inline-flex flex-wrap items-center gap-x-1 text-[10px] leading-5 ${styles.text}`}>
      <span>Developed by Munachi</span>
      <span aria-hidden="true">·</span>
      <a
        href={GITHUB_PROFILE}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="GitHub profile for Munachi (opens in a new tab)"
        className={`inline-flex items-center gap-1 rounded-sm underline-offset-2 transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent ${styles.link}`}
      >
        GitHub
        <Icon name="external" className="h-3 w-3" />
      </a>
    </span>
  );
}
