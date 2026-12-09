"use client";

import { useEffect } from "react";

/**
 * Detects a genuine server-side session change (sign-out or account switch in
 * another tab) and makes this tab follow the server identity.
 */
export function SessionGuard({ userId }: { userId: string }) {
  useEffect(() => {
    let cancelled = false;

    async function check() {
      try {
        const response = await fetch("/api/session", { cache: "no-store" });
        if (!response.ok || cancelled) return;
        const data = (await response.json()) as { userId?: string | null };
        if (data.userId === userId) return;
        if (data.userId) {
          window.location.reload();
        } else {
          window.location.assign("/login?session=ended");
        }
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

  return null;
}
