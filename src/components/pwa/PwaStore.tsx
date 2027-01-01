"use client";

import { useEffect, useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

type PushState = "unsupported" | "unknown" | "enabled" | "denied" | "disabled" | "working";

export interface PwaState {
  canInstall: boolean;
  installed: boolean;
  pushState: PushState;
  promptInstall: () => Promise<void>;
  enablePush: () => Promise<{ ok: boolean; reason?: string }>;
  disablePush: () => Promise<void>;
  clearPwaData: () => Promise<void>;
}

let installPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
let pushState: PushState = "unknown";
let initialized = false;
const listeners = new Set<() => void>();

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

function setPushState(next: PushState) {
  pushState = next;
  emit();
}

async function promptInstall() {
  if (!installPrompt) return;
  await installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  emit();
}

async function enablePush(): Promise<{ ok: boolean; reason?: string }> {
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
}

async function disablePush() {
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
}

async function clearPwaData() {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.ready.catch(() => null);
  registration?.active?.postMessage({ type: "CLEAR_NIFES_CACHES" });
  if ("caches" in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
  }
}

function buildSnapshot(): PwaState {
  return {
    canInstall: Boolean(installPrompt) && !installed,
    installed,
    pushState,
    promptInstall,
    enablePush,
    disablePush,
    clearPwaData,
  };
}

let snapshot = buildSnapshot();
const serverSnapshot = buildSnapshot();

function emit() {
  snapshot = buildSnapshot();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

function getServerSnapshot() {
  return serverSnapshot;
}

function initializePwa() {
  if (initialized || typeof window === "undefined") return () => undefined;
  initialized = true;

  installed = window.matchMedia("(display-mode: standalone)").matches;
  if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }
  const onPrompt = (event: Event) => {
    event.preventDefault();
    installPrompt = event as BeforeInstallPromptEvent;
    emit();
  };
  const onInstalled = () => {
    installed = true;
    installPrompt = null;
    emit();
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
  emit();

  return () => {
    initialized = false;
    window.removeEventListener("beforeinstallprompt", onPrompt);
    window.removeEventListener("appinstalled", onInstalled);
  };
}

/** Mount once near the root. Renders nothing and never wraps page content. */
export function PwaListener() {
  useEffect(() => initializePwa(), []);
  return null;
}

export function usePwa(): PwaState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
