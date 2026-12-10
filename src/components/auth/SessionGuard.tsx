"use client";

import { useEffect, useState } from "react";

const TAB_OWNER_KEY = "nifes-session-tab-owner";

/**
 * Cookies are shared by every tab on an origin, so two tabs cannot hold two
 * independent member sessions safely. When another tab changes the shared
 * session, this tab blocks its content and requires an explicit choice instead
 * of silently rendering the other account's data.
 */
export function SessionGuard({
  userId,
  logoutAction,
}: {
  userId: string;
  logoutAction: () => void | Promise<void>;
}) {
  const [state, setState] = useState<"ok" | "changed">("ok");

  useEffect(() => {
    try {
      const owner = window.sessionStorage.getItem(TAB_OWNER_KEY);
      if (!owner) {
        window.sessionStorage.setItem(TAB_OWNER_KEY, userId);
      } else if (owner !== userId) {
        setState("changed");
      }
    } catch {
      // Session storage can be unavailable in hardened browsers.
    }
  }, [userId]);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      try {
        const response = await fetch("/api/session", { cache: "no-store" });
        if (!response.ok || cancelled) return;
        const data = (await response.json()) as { userId?: string | null };
        if (data.userId === userId) return;
        if (!data.userId) {
          window.location.assign("/login?session=ended");
          return;
        }
        setState("changed");
      } catch {
        // Network hiccups must not sign the member out locally.
      }
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") void check();
    }

    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisibilityChange);
    const interval = window.setInterval(check, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [userId]);

  if (state === "ok") return null;

  return (
    <div
      className="fixed inset-0 z-[200] grid place-items-center bg-[var(--app-bg)]/95 p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="session-changed-title"
      aria-describedby="session-changed-description"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xl">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--app-accent-text)]">Session changed</p>
        <h2 id="session-changed-title" className="mt-2 text-lg font-semibold text-[var(--app-text)]">
          Another tab changed the signed-in account
        </h2>
        <p id="session-changed-description" className="mt-2 text-sm leading-6 text-[var(--app-text-muted)]">
          This tab was opened for a different account. To protect member data, it will not display the current account&apos;s portal until you choose how to continue.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary text-xs"
            onClick={() => {
              try {
                window.sessionStorage.setItem(TAB_OWNER_KEY, userId);
              } catch {
                // Reload still lets the server session win.
              }
              window.location.reload();
            }}
          >
            Use this account in this tab
          </button>
          <form
            action={logoutAction}
            onSubmit={() => {
              try {
                window.sessionStorage.removeItem(TAB_OWNER_KEY);
              } catch {
                // The sign-out request is still sent.
              }
            }}
          >
            <button type="submit" className="btn-secondary text-xs">Sign out</button>
          </form>
        </div>
      </div>
    </div>
  );
}
