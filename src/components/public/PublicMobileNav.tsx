"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PUBLIC_MOBILE_EXTRA, PUBLIC_NAV } from "@/content/public-nav";

export function PublicMobileNav() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeMenu(true);
      }
    }

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      closeMenu(true);
    }

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    panelRef.current?.querySelector<HTMLElement>("a, button")?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  function closeMenu(returnFocus = false) {
    setOpen(false);
    if (returnFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  }

  return (
    <div className="relative lg:hidden">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="public-mobile-menu"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        className="grid h-11 w-11 cursor-pointer place-items-center rounded-full border border-[#111016]/20 bg-transparent text-[#111016] transition hover:border-[#c2186f]/45 hover:text-[#c2186f]"
      >
        {open ? (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
          </svg>
        )}
      </button>

      <button
        type="button"
        aria-label="Close navigation menu"
        aria-hidden={!open}
        tabIndex={-1}
        onClick={() => closeMenu(true)}
        className={`fixed inset-0 z-40 cursor-default bg-[#111016]/35 backdrop-blur-[2px] transition duration-300 ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
      />
      <div
        id="public-mobile-menu"
        ref={panelRef}
        aria-hidden={!open}
        inert={!open}
        className={`public-mobile-panel absolute right-0 top-full z-50 mt-3 max-h-[calc(100dvh-5.5rem)] w-[min(20rem,calc(100vw-2.5rem))] origin-top-right overflow-y-auto overscroll-contain rounded-3xl border border-[#111016]/15 bg-[#f3efe6] p-3 shadow-[0_30px_80px_-30px_rgba(17,16,22,0.65)] transition duration-300 ${
          open ? "visible translate-y-0 scale-100 opacity-100" : "invisible -translate-y-2 scale-[0.98] opacity-0"
        }`}
      >
        <nav
          aria-label="Mobile navigation"
          className="grid"
          onClick={(event) => {
            const target = event.target as HTMLElement;
            if (target.closest("a, button")) setOpen(false);
          }}
        >
          {PUBLIC_NAV.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="rounded-2xl px-4 py-3 font-display text-2xl font-extrabold tracking-[-0.04em] text-[#111016] transition hover:bg-white"
            >
              {label}
            </Link>
          ))}
          {PUBLIC_MOBILE_EXTRA.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="rounded-2xl px-4 py-3 text-sm font-bold text-[#3d3942] transition hover:bg-white"
            >
              {label}
            </Link>
          ))}
          <Link href="/register" className="public-btn public-btn-dark mt-2">
            Join the fellowship
          </Link>
        </nav>
      </div>
    </div>
  );
}
