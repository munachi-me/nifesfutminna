"use client";

import { usePwa } from "./PwaProvider";

export function PwaInstallCard() {
  const { canInstall, installed, promptInstall } = usePwa();
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="font-semibold text-slate-900">{installed ? "App installed" : "Install the member app"}</p>
      <p className="mt-1 text-xs leading-5 text-slate-500">
        Add NIFES FUTMinna to your home screen for faster access, offline fallback and push notifications.
      </p>
      {canInstall ? (
        <button type="button" onClick={() => void promptInstall()} className="btn-primary mt-3">
          Install app
        </button>
      ) : (
        <p className="mt-2 text-xs text-slate-500">
          {installed
            ? "You are using the installed app."
            : "On iPhone, open the Share menu in Safari and choose “Add to Home Screen”. On Android, use the browser menu and choose “Install app”."}
        </p>
      )}
    </div>
  );
}
