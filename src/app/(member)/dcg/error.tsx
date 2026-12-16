"use client";

import { useEffect } from "react";

export default function DcgError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Keep the message out of the UI; the boundary is the retry point.
    console.error("DCG workspace failed to load", error.digest ?? "");
  }, [error]);

  return (
    <div className="app-panel space-y-3 p-5" role="alert">
      <h2 className="text-sm font-semibold text-[var(--app-text)]">We could not load your DCG workspace</h2>
      <p className="text-xs leading-5 text-[var(--app-text-muted)]">
        The membership check did not complete. Your DCG membership has not changed.
      </p>
      <button type="button" onClick={reset} className="btn-secondary px-3 py-1.5 text-xs">
        Try again
      </button>
    </div>
  );
}
