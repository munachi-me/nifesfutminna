/**
 * Birthday flyer helpers shared by the service and UI: template settings,
 * download names and the cache key. Rendering lives in ./flyer/render.ts and
 * template positions live in ./flyer/templates/.
 */

export interface BirthdayTemplateSettings {
  eyebrow: string;
  greeting: string;
  message: string;
  footer: string;
  accent: string;
  chapter: string;
}

export const BIRTHDAY_ACCENTS = [
  { value: "#d4a72c", label: "NIFES gold" },
  { value: "#f0c75e", label: "Warm gold" },
  { value: "#f8fafc", label: "Clean white" },
] as const;

/**
 * `message` is the editable birthday message used on the flyer. The other
 * fields are kept for stored-settings compatibility. The clean template
 * supplies its own heading and tagline, so they do not affect the flyer.
 */
export const DEFAULT_BIRTHDAY_TEMPLATE: BirthdayTemplateSettings = {
  eyebrow: "NIFES FUTMINNA CELEBRATES",
  greeting: "HAPPY BIRTHDAY",
  message: "We love you and there is nothing you can do about it. May God bless your new year with grace, wisdom and abundant joy.",
  footer: "Students reaching students for Christ.",
  accent: "#d4a72c",
  chapter: "FUTMinna Chapter",
};

/** Minimal member data the flyer may use. No birth year, phone, email or matric number. */
export interface FlyerMember {
  id: string;
  name: string;
  photoFileId: string | null;
  campusKey: string;
  campusName: string;
  familyName: string | null;
  unitNames: string[];
  academicLevel: string | null;
  designation?: string | null;
}

function xmlSafe(value: string): string {
  return value.replace(/[<>&"']/g, "");
}

function clean(value: unknown, fallback: string, maxLength = 160): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed ? xmlSafe(trimmed).slice(0, maxLength) : fallback;
}

function normalizeAccent(value: unknown): string {
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    const approved = BIRTHDAY_ACCENTS.find((accent) => accent.value === normalized);
    if (approved) return approved.value;
  }
  return DEFAULT_BIRTHDAY_TEMPLATE.accent;
}

export function normalizeBirthdayTemplateSettings(value: unknown): BirthdayTemplateSettings {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    eyebrow: clean(raw.eyebrow, DEFAULT_BIRTHDAY_TEMPLATE.eyebrow, 48),
    greeting: clean(raw.greeting, DEFAULT_BIRTHDAY_TEMPLATE.greeting, 40),
    message: clean(raw.message, DEFAULT_BIRTHDAY_TEMPLATE.message, 180),
    footer: clean(raw.footer, DEFAULT_BIRTHDAY_TEMPLATE.footer, 72),
    accent: normalizeAccent(raw.accent),
    chapter: clean(raw.chapter, DEFAULT_BIRTHDAY_TEMPLATE.chapter, 40),
  };
}

export function birthdayFlyerFileName(name: string, year: number, extension: "jpg" | "png" = "jpg"): string {
  const safeName =
    name
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "Member";
  return `NIFES-Birthday-${safeName}-${year}.${extension}`;
}

/**
 * Cache key for a rendered flyer. Any change to the flyer's inputs changes the
 * key, so a stale image is never reused.
 */
export function birthdayProfileHash(
  member: FlyerMember,
  templateKey: string,
  settings: BirthdayTemplateSettings,
): string {
  return [
    member.id,
    member.name,
    member.photoFileId ?? "",
    member.familyName ?? "",
    templateKey,
    settings.message,
  ].join("|");
}

/**
 * Cache identity for a rendered flyer. It covers the selected template (ID,
 * configVersion and the month it was registered for), the template-settings
 * version, and the birthday's real day and month. A flyer rendered with January's
 * template for a February birthday therefore never matches a flyer rendered with
 * February's own template once February is added.
 */
export function birthdayFlyerTemplateKey(
  selection: { templateMonth: number; config: { id: string; configVersion: number } },
  templateVersion: number,
  birthday: { day: number; month: number },
): string {
  return [
    `template=${selection.config.id}@${selection.config.configVersion}`,
    `templateMonth=${selection.templateMonth}`,
    `settings=${templateVersion}`,
    `birthday=${birthday.month}-${birthday.day}`,
  ].join(";");
}
