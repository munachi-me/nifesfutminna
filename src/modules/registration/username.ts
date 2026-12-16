export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
export const USERNAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]{2,29}$/;

export type UsernameValidation =
  | { ok: true; username: string; normalized: string }
  | { ok: false; reason: "REQUIRED" | "TOO_SHORT" | "TOO_LONG" | "INVALID_CHARACTERS" };

export function normalizeUsername(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

export function validateUsername(value: string | null | undefined): UsernameValidation {
  const username = (value ?? "").trim();
  if (!username) return { ok: false, reason: "REQUIRED" };
  if (username.length < USERNAME_MIN_LENGTH) return { ok: false, reason: "TOO_SHORT" };
  if (username.length > USERNAME_MAX_LENGTH) return { ok: false, reason: "TOO_LONG" };
  if (!USERNAME_PATTERN.test(username)) return { ok: false, reason: "INVALID_CHARACTERS" };
  return { ok: true, username, normalized: normalizeUsername(username) };
}
