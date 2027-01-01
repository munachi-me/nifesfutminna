"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

type PushState = "unsupported" | "unknown" | "enabled" | "denied" | "disabled" | "working";

interface PwaContextValue {
  canInstall: boolean;
  installed: boolean;
  pushState: PushState;
  promptInstall: () => Promise<void>;
  enablePush: () => Promise<{ ok: boolean; reason?: string }>;
  disablePush: () => Promise<void>;
  clearPwaData: () => Promise<void>;
}

const PwaContext = createContext<PwaContextValue | null>(null);

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [pushState, setPushState] = useState<PushState>("unknown");

  useEffect(() => {
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setPushState("unsupported");
    } else if (Notification.permission === "denied") {
      setPushState("denied");
    } else {
      currentSubscription()
        .then((subscription) => setPushState(subscription ? "enabled" : "disabled"))
        .catch(() => setPushState("disabled"));
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }, [installPrompt]);

  const enablePush = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setPushState("unsupported");
      return { ok: false, reason: "UNSUPPORTED" };
    }
    setPushState("working");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState(permission === "denied" ? "denied" : "disabled");
        return { ok: false, reason: "PERMISSION_DENIED" };
      }
      const keyResponse = await fetch("/api/push/public-key", { cache: "no-store" });
      const keyBody = (await keyResponse.json()) as { configured?: boolean; publicKey?: string | null };
      if (!keyBody.configured || !keyBody.publicKey) {
        setPushState("disabled");
        return { ok: false, reason: "WEB_PUSH_NOT_CONFIGURED" };
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyBody.publicKey) as BufferSource,
        }));
      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: subscription.toJSON(), deviceName: navigator.platform }),
      });
      if (!response.ok) {
        setPushState("disabled");
        return { ok: false, reason: "SUBSCRIBE_FAILED" };
      }
      setPushState("enabled");
      return { ok: true };
    } catch {
      setPushState("disabled");
      return { ok: false, reason: "SUBSCRIBE_FAILED" };
    }
  }, []);

  const disablePush = useCallback(async () => {
    setPushState("working");
    try {
      const subscription = await currentSubscription();
      if (subscription) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        }).catch(() => undefined);
        await subscription.unsubscribe();
      }
    } finally {
      setPushState("disabled");
    }
  }, []);

  const clearPwaData = useCallback(async () => {
    if (!("serviceWorker" in navigator)) return;
    const registration = await navigator.serviceWorker.ready.catch(() => null);
    registration?.active?.postMessage({ type: "CLEAR_NIFES_CACHES" });
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
  }, []);

  const value = useMemo(
    () => ({
      canInstall: Boolean(installPrompt) && !installed,
      installed,
      pushState,
      promptInstall,
      enablePush,
      disablePush,
      clearPwaData,
    }),
    [clearPwaData, disablePush, enablePush, installPrompt, installed, promptInstall, pushState],
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

export function usePwa(): PwaContextValue {
  const context = useContext(PwaContext);
  if (!context) throw new Error("usePwa must be used inside PwaProvider");
  return context;
}
