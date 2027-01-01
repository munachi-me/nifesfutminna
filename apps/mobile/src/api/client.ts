import Constants from "expo-constants";

const API_URL = (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? "https://nifesfutminna.vercel.app";
const PREFIX = "/api/mobile/v1";

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
  ) {
    super(message ?? code);
  }
}

export async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null; signal?: AbortSignal } = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  try {
    const response = await fetch(`${API_URL}${PREFIX}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
    const data = (await response.json().catch(() => ({}))) as T;
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "NETWORK_ERROR" } as T };
  }
}

export function apiUrl(path: string): string {
  return `${API_URL}${path}`;
}

/** API photo URLs are root-relative so web and native can share responses. */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return /^https?:\/\//i.test(path) ? path : apiUrl(path);
}

export function errorMessage(data: unknown, fallback = "Something went wrong. Please try again."): string {
  const code = typeof data === "object" && data !== null && "error" in data ? String((data as { error?: unknown }).error) : "";
  const messages: Record<string, string> = {
    INVALID_CREDENTIALS: "That email/username and password do not match.",
    EMAIL_NOT_VERIFIED: "Verify your email before signing in.",
    EMAIL_EXISTS: "An account already uses that email address.",
    USERNAME_TAKEN: "That username is already taken.",
    USERNAME_INVALID: "Use 3–30 letters, numbers or underscores, starting with a letter.",
    USERNAME_TOO_SHORT: "Usernames need at least 3 characters.",
    USERNAME_TOO_LONG: "Usernames can be at most 30 characters.",
    PASSWORD_TOO_SHORT: "Use a password with at least 10 characters.",
    RATE_LIMITED: "Too many attempts. Please wait a few minutes.",
    NETWORK_ERROR: "No connection. Check your internet and try again.",
    INVALID_CODE: "That code is not valid.",
    CODE_EXPIRED: "That code has expired. Request a new one.",
    TOO_MANY_ATTEMPTS: "Too many attempts. Request a new code later.",
    PHOTO_REQUIRED: "Add a profile photo to continue.",
    PHOTO_INVALID: "Choose a JPEG, PNG or WebP image under the upload limit.",
    PROFILE_INCOMPLETE: "Complete all required profile fields.",
    GENDER_REQUIRED: "Select your gender.",
    CAMPUS_REQUIRED: "Select your campus.",
    LEVEL_REQUIRED: "Select your academic level.",
    BIRTHDAY_INVALID: "Choose a valid birthday.",
    SAVE_FAILED: "Your profile could not be saved. Please try again.",
    FORBIDDEN: "You do not have permission to do that.",
    UNAUTHENTICATED: "Please sign in again.",
    ACCOUNT_UNAVAILABLE: "This account is not available. Contact an administrator.",
  };
  return messages[code] ?? fallback;
}
