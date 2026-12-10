"use client";

import { useRouter } from "next/navigation";

export function PublicBackLink({
  fallback,
  label = "Back",
  className = "",
  tone = "default",
}: {
  fallback: string;
  label?: string;
  className?: string;
  tone?: "default" | "overlay";
}) {
  const router = useRouter();

  function goBack() {
    let referrer: URL | null = null;
    try {
      referrer = document.referrer ? new URL(document.referrer) : null;
    } catch {
      referrer = null;
    }

    const sameOriginPrevious =
      referrer !== null &&
      referrer.origin === window.location.origin &&
      referrer.href !== window.location.href;

    if (sameOriginPrevious && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(fallback);
  }

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label={`Go back to ${label}`}
      title={label}
      className={`public-back-link public-back-link--icon ${tone === "overlay" ? "public-back-link--overlay" : ""} ${className}`.trim()}
    >
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
        <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
