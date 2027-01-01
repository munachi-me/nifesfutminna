const GITHUB_PROFILE = "https://github.com/munachi-me";

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.25 5.68.41.35.78 1.05.78 2.12 0 1.53-.01 2.76-.01 3.14 0 .3.21.67.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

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
        className={`inline-flex items-center rounded-sm underline-offset-2 transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent ${styles.link}`}
      >
        <GitHubIcon />
      </a>
    </span>
  );
}
