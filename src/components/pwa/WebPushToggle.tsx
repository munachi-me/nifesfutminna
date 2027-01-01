"use client";

import { useState } from "react";
import { usePwa } from "./PwaProvider";

export function WebPushToggle() {
  const { pushState, enablePush, disablePush } = usePwa();
  const [message, setMessage] = useState<string | null>(null);
  const working = pushState === "working";

  async function enable() {
    const result = await enablePush();
    if (!result.ok) {
      setMessage(
        result.reason === "WEB_PUSH_NOT_CONFIGURED"
          ? "Web push is not configured on this deployment yet."
          : result.reason === "PERMISSION_DENIED"
            ? "Notifications are blocked in your browser settings."
            : "Could not enable push notifications.",
      );
    } else {
      setMessage("Push notifications are enabled on this device.");
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <p className="text-sm font-semibold text-slate-800">Device push notifications</p>
      <p className="mt-1 text-xs leading-5 text-slate-500">
        Get program, membership and birthday updates even when the app is closed. Essential security notices are always delivered.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {pushState === "enabled" ? (
          <button type="button" onClick={() => void disablePush()} disabled={working} className="btn-secondary">
            {working ? "Working…" : "Disable on this device"}
          </button>
        ) : (
          <button type="button" onClick={() => void enable()} disabled={working || pushState === "unsupported" || pushState === "denied"} className="btn-primary">
            {working ? "Working…" : "Enable on this device"}
          </button>
        )}
      </div>
      {pushState === "unsupported" ? <p className="mt-2 text-xs text-slate-500">This browser does not support Web Push.</p> : null}
      {pushState === "denied" ? <p className="mt-2 text-xs text-slate-500">Notifications are blocked for this site. Enable them in browser settings.</p> : null}
      {message ? <p className="mt-2 text-xs text-slate-600">{message}</p> : null}
    </div>
  );
}
