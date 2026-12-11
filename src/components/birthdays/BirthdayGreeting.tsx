"use client";

import { useEffect, useState } from "react";

export function BirthdayGreeting({ name, year }: { name: string; year: number }) {
  const [visible, setVisible] = useState(false);
  const key = `nifes-birthday-greeting-${year}`;

  useEffect(() => {
    if (window.localStorage.getItem(key) !== "dismissed") setVisible(true);
  }, [key]);

  function dismiss() {
    window.localStorage.setItem(key, "dismissed");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <section
      role="status"
      aria-label="Birthday greeting"
      className="relative overflow-hidden rounded-2xl border border-[var(--app-brand-border)] bg-[var(--app-brand-soft)] px-4 py-4 sm:px-5"
    >
      <div className="absolute -right-8 -top-10 h-32 w-32 rounded-full border-[18px] border-white/30" aria-hidden />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--app-brand-text)]">Happy birthday</p>
          <h2 className="mt-1 font-display text-lg font-extrabold tracking-[-0.02em] text-[var(--app-text)] sm:text-xl">
            Happy Birthday, {name}! 🎉
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-[var(--app-text-secondary)]">
            The NIFES FUTMinna family celebrates you today. May this new year be filled with grace, strength and joy.
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="shrink-0 rounded-full border border-[var(--app-brand-border)] bg-[var(--app-surface)] px-2.5 py-1 text-[10px] font-semibold text-[var(--app-text-secondary)] transition hover:text-[var(--app-text)]"
          aria-label="Dismiss birthday greeting"
        >
          Dismiss
        </button>
      </div>
    </section>
  );
}
