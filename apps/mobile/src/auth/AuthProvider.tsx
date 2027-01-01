import * as SecureStore from "expo-secure-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch } from "../api/client";
import type { MobileLoginResponse, MobileUser } from "../types";
import { unregisterPushDevice } from "../push/push";

const TOKEN_KEY = "nifes.mobile.authToken";

export type AuthResult = { ok: true } | { ok: false; code: string; email?: string };

interface AuthContextValue {
  token: string | null;
  user: MobileUser | null;
  ready: boolean;
  busy: boolean;
  sessionError: boolean;
  login: (identifier: string, password: string) => Promise<AuthResult>;
  register: (input: { name: string; email: string; username: string; password: string }) => Promise<AuthResult>;
  verifyEmail: (email: string, otp: string, password?: string) => Promise<AuthResult>;
  resendVerification: (email: string) => Promise<AuthResult>;
  completeOnboarding: (input: unknown) => Promise<AuthResult>;
  updateProfile: (input: Record<string, unknown>) => Promise<AuthResult>;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<MobileUser | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sessionError, setSessionError] = useState(false);

  const loadSession = useCallback(async (nextToken: string) => {
    const result = await apiFetch<{ user: MobileUser }>("/me", { token: nextToken });
    if (result.ok && result.data.user) {
      setUser(result.data.user);
      setSessionError(false);
      return true;
    }
    if (result.status === 401) {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      setToken(null);
      setUser(null);
      setSessionError(false);
      return false;
    }
    setSessionError(true);
    return false;
  }, []);

  useEffect(() => {
    (async () => {
      const stored = await SecureStore.getItemAsync(TOKEN_KEY);
      if (stored) {
        setToken(stored);
        await loadSession(stored);
      }
      setReady(true);
    })().catch(() => setReady(true));
  }, [loadSession]);

  const login = useCallback(async (identifier: string, password: string): Promise<AuthResult> => {
    setBusy(true);
    try {
      const result = await apiFetch<MobileLoginResponse & { error?: string; email?: string }>("/auth/login", {
        method: "POST",
        body: { identifier, password },
      });
      if (!result.ok || !result.data.token) {
        return { ok: false, code: result.data.error ?? "LOGIN_FAILED", email: result.data.email };
      }
      await SecureStore.setItemAsync(TOKEN_KEY, result.data.token);
      setToken(result.data.token);
      setUser(result.data.user);
      setSessionError(false);
      return { ok: true };
    } finally {
      setBusy(false);
    }
  }, []);

  const register = useCallback(
    async (input: { name: string; email: string; username: string; password: string }): Promise<AuthResult> => {
      setBusy(true);
      try {
        const result = await apiFetch<{ error?: string }>("/auth/register", { method: "POST", body: input });
        return result.ok ? { ok: true } : { ok: false, code: result.data.error ?? "REGISTRATION_FAILED" };
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const verifyEmail = useCallback(
    async (email: string, otp: string, password?: string): Promise<AuthResult> => {
      setBusy(true);
      try {
        const result = await apiFetch<{ error?: string }>("/auth/verify-email", { method: "POST", body: { email, otp } });
        if (!result.ok) return { ok: false, code: result.data.error ?? "INVALID_CODE" };
        if (password) return await login(email, password);
        return { ok: true };
      } finally {
        setBusy(false);
      }
    },
    [login],
  );

  const resendVerification = useCallback(async (email: string): Promise<AuthResult> => {
    const result = await apiFetch<{ error?: string }>("/auth/resend-verification", { method: "POST", body: { email } });
    return result.ok ? { ok: true } : { ok: false, code: result.data.error ?? "RESEND_FAILED" };
  }, []);

  const completeOnboarding = useCallback(
    async (input: unknown): Promise<AuthResult> => {
      if (!token) return { ok: false, code: "UNAUTHENTICATED" };
      setBusy(true);
      try {
        const result = await apiFetch<{ user?: MobileUser; error?: string }>("/me/complete", {
          method: "POST",
          token,
          body: input,
        });
        if (!result.ok || !result.data.user) return { ok: false, code: result.data.error ?? "SAVE_FAILED" };
        setUser(result.data.user);
        return { ok: true };
      } finally {
        setBusy(false);
      }
    },
    [token],
  );

  const updateProfile = useCallback(
    async (input: Record<string, unknown>): Promise<AuthResult> => {
      if (!token) return { ok: false, code: "UNAUTHENTICATED" };
      setBusy(true);
      try {
        const result = await apiFetch<{ user?: MobileUser; error?: string }>("/me", { method: "PATCH", token, body: input });
        if (!result.ok || !result.data.user) return { ok: false, code: result.data.error ?? "SAVE_FAILED" };
        setUser(result.data.user);
        return { ok: true };
      } finally {
        setBusy(false);
      }
    },
    [token],
  );

  const refresh = useCallback(async () => {
    if (!token) return;
    await loadSession(token);
  }, [loadSession, token]);

  const signOut = useCallback(async () => {
    if (token) {
      await unregisterPushDevice(token);
      await apiFetch("/auth/logout", { method: "POST", token }).catch(() => undefined);
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setSessionError(false);
  }, [token]);

  const value = useMemo(
    () => ({
      token,
      user,
      ready,
      busy,
      sessionError,
      login,
      register,
      verifyEmail,
      resendVerification,
      completeOnboarding,
      updateProfile,
      refresh,
      signOut,
    }),
    [busy, completeOnboarding, login, ready, refresh, register, resendVerification, sessionError, signOut, token, updateProfile, user, verifyEmail],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
