"use client";

import { useRouter } from "next/navigation";

export function PublicBackLink({
  fallback,
  label = "Back",
  className = "",
}: {
  fallback: string;
  label?: string;
  className?: string;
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
    <button type="button" onClick={goBack} className={`public-back-link ${className}`.trim()}>
      <span aria-hidden>←</span>
      <span>{label}</span>
    </button>
  );
}
