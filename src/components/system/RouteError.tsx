"use client";

import { useEffect } from "react";
import Link from "next/link";

export function RouteError({
  error,
  reset,
  variant = "app",
  homeHref = "/",
  homeLabel = "Back to home",
  title = "Something went wrong",
  description = "The page could not be loaded. Your data is safe. Try again, or return to a stable page.",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  variant?: "app" | "public";
  homeHref?: string;
  homeLabel?: string;
  title?: string;
  description?: string;
}) {
  useEffect(() => {
    console.error("Route error", error);
  }, [error]);

  const isPublic = variant === "public";

  return (
    <div
      role="alert"
      className={
        isPublic
          ? "mx-auto flex min-h-[60vh] w-full max-w-2xl flex-col items-center justify-center px-5 py-20 text-center"
          : "mx-auto flex min-h-[50vh] w-full max-w-2xl flex-col items-center justify-center px-5 py-16 text-center"
      }
    >
      <span
        className={
          isPublic
            ? "grid h-12 w-12 place-items-center rounded-2xl border border-[#ded4c4] bg-white text-[#b01360]"
            : "grid h-12 w-12 place-items-center rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-soft)] text-[var(--app-danger-text)]"
        }
        aria-hidden
      >
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M12 9v4m0 4h.01M10.3 3.9 2.4 17.5A1.8 1.8 0 0 0 4 20h16a1.8 1.8 0 0 0 1.6-2.5L13.7 3.9a2 2 0 0 0-3.4 0Z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <h1 className={isPublic ? "mt-5 font-display text-3xl text-[#17162e]" : "mt-5 text-xl font-semibold text-[var(--app-text)]"}>
        {title}
      </h1>
      <p className={isPublic ? "mt-2 text-sm leading-6 text-[#6f6670]" : "mt-2 text-sm leading-6 text-[var(--app-text-muted)]"}>
        {description}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => reset()} className={isPublic ? "public-btn public-btn-dark" : "btn-primary"}>
          Try again
        </button>
        <Link href={homeHref} className={isPublic ? "public-btn public-btn-outline" : "btn-secondary"}>
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}
