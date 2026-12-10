const NIGERIAN_MOBILE = /^0(70|71|80|81|90|91)\d{8}$/;
const NIGERIAN_INTERNATIONAL = /^234(70|71|80|81|90|91)\d{8}$/;

/**
 * Normalizes a Nigerian mobile number or an explicitly international number
 * to E.164. Bare international digits are rejected because they are
 * ambiguous with local formats; international entries must use "+" or "00".
 */
export function normalizePhoneNumber(input: string | null | undefined): string | null {
  if (!input?.trim()) return null;
  const raw = input.trim();
  if (!/^[+()\d\s.-]+$/.test(raw)) return null;

  let digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("00")) digits = digits.slice(2);

  if (digits.startsWith("0")) {
    return NIGERIAN_MOBILE.test(digits) ? `+234${digits.slice(1)}` : null;
  }

  if (digits.startsWith("234")) {
    return NIGERIAN_INTERNATIONAL.test(digits) ? `+${digits}` : null;
  }

  const explicitlyInternational = raw.startsWith("+") || raw.startsWith("00");
  if (!explicitlyInternational) return null;
  if (digits.startsWith("0") || digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
}

export function isValidPhoneNumber(input: string | null | undefined): boolean {
  return normalizePhoneNumber(input) !== null;
}

export const PHONE_VALIDATION_MESSAGE =
  "Enter a valid phone number, for example 0803 123 4567 or +234 803 123 4567.";
