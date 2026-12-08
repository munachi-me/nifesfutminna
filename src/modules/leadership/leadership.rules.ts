export type LeadershipContactCandidate = {
  effectiveFrom: Date;
  effectiveUntil: Date | null;
  position: { key: string; campusId: string };
  user: { name: string; phone: string | null; status: string };
};

export type PublicPresidentContact = {
  campusId: string;
  name: string;
  phone: string;
};

/**
 * Selects the current active campus President with a usable profile phone.
 * When a campus is supplied, only that campus's candidates are considered.
 */
export function selectPublicPresidentContact(
  candidates: LeadershipContactCandidate[],
  now = new Date(),
  campusId?: string,
): PublicPresidentContact | null {
  const current = candidates
    .filter(
      (candidate) =>
        candidate.position.key === "PRESIDENT" &&
        (campusId === undefined || candidate.position.campusId === campusId) &&
        candidate.user.status === "ACTIVE" &&
        Boolean(candidate.user.phone?.trim()) &&
        candidate.effectiveFrom <= now &&
        (candidate.effectiveUntil === null || candidate.effectiveUntil > now),
    )
    .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime());

  const selected = current[0];
  if (!selected?.user.phone) return null;

  return {
    campusId: selected.position.campusId,
    name: selected.user.name,
    phone: selected.user.phone.trim(),
  };
}

export function phoneHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** Contact actions are hidden when the stored value cannot produce a usable link. */
export function isValidContactPhone(phone: string | null | undefined): boolean {
  return normalizeWhatsAppNumber(phone) !== null;
}

export function isValidContactEmail(email: string | null | undefined): boolean {
  return Boolean(email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()));
}


/**
 * Normalizes a registered phone number for wa.me. Nigerian local numbers are
 * converted to the international 234 prefix; spaces, brackets and "+" are removed.
 */
export function normalizeWhatsAppNumber(phone: string | null | undefined): string | null {
  if (!phone?.trim()) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) digits = `234${digits.slice(1)}`;
  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

export function whatsappHref(phone: string | null | undefined): string | null {
  const number = normalizeWhatsAppNumber(phone);
  return number ? `https://wa.me/${number}` : null;
}
