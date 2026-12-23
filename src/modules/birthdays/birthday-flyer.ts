import sharp from "sharp";
import { BIRTHDAY_FONT_BOLD, BIRTHDAY_FONT_REGULAR } from "./birthday-fonts";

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

export const DEFAULT_BIRTHDAY_TEMPLATE: BirthdayTemplateSettings = {
  eyebrow: "NIFES FUTMINNA CELEBRATES",
  greeting: "HAPPY BIRTHDAY",
  message: "We love you and there is nothing you can do about it. May God bless your new year with grace, wisdom and abundant joy.",
  footer: "Students reaching students for Christ.",
  accent: "#d4a72c",
  chapter: "FUTMinna Chapter",
};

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

export interface RenderBirthdayFlyerInput {
  member: FlyerMember;
  template: BirthdayTemplateSettings;
  photo: Buffer | null;
  logo?: Buffer | null;
  format?: "jpeg" | "png";
}

export interface RenderedBirthdayFlyer {
  buffer: Buffer;
  mimeType: "image/jpeg" | "image/png";
  width: 1080;
  height: 1350;
  fileName: string;
}

const WIDTH = 1080;
const HEIGHT = 1350;
const PHOTO_SIZE = 540;

const NAVY = "#06142e";
const NAVY_DEEP = "#030b1b";
const ROYAL = "#173a78";
const ROYAL_LIGHT = "#2a58a8";
const WHITE = "#f8fafc";
const SOFT_WHITE = "#dbe7ff";

function xml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function clean(value: unknown, fallback: string, maxLength = 160): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed ? trimmed.slice(0, maxLength) : fallback;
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
  const safeName = name
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "Member";
  return `NIFES-Birthday-${safeName}-${year}.${extension}`;
}

export function birthdayProfileHash(member: FlyerMember, templateVersion: number, settings: BirthdayTemplateSettings): string {
  return [
    member.id,
    member.name,
    member.photoFileId ?? "",
    member.campusKey,
    member.campusName,
    member.familyName ?? "",
    member.unitNames.join(","),
    member.academicLevel ?? "",
    member.designation ?? "",
    templateVersion,
    settings.eyebrow,
    settings.greeting,
    settings.message,
    settings.footer,
    settings.accent,
    settings.chapter,
  ].join("|");
}

function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

function wrapWords(value: string, maxChars: number, maxLines: number): string[] {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars || !current) {
      current = next;
      continue;
    }
    lines.push(current);
    current = word;
    if (lines.length === maxLines - 1) break;
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === 0) return [value];
  const consumed = lines.join(" ").length;
  if (consumed < value.length) lines[lines.length - 1] = `${lines[lines.length - 1]!.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
  return lines;
}

function nameLayout(name: string): { size: number; lines: string[] } {
  const length = name.length;
  const size = length > 42 ? 46 : length > 32 ? 54 : length > 22 ? 64 : 76;
  const maxChars = Math.max(12, Math.floor(900 / (size * 0.58)));
  return { size, lines: wrapWords(name, maxChars, 3) };
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "N";
}

async function photoPanel(photo: Buffer | null, member: FlyerMember, accent: string): Promise<Buffer> {
  if (photo) {
    try {
      const rounded = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${PHOTO_SIZE}" height="${PHOTO_SIZE}"><rect width="${PHOTO_SIZE}" height="${PHOTO_SIZE}" rx="28" fill="white"/></svg>`,
      );
      return await sharp(photo)
        .rotate()
        .resize(PHOTO_SIZE, PHOTO_SIZE, { fit: "cover", position: "north" })
        .composite([{ input: rounded, blend: "dest-in" }])
        .png()
        .toBuffer();
    } catch {
      // Fall through to the monogram panel.
    }
  }

  const label = xml(initials(member.name));
  return sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${PHOTO_SIZE}" height="${PHOTO_SIZE}">
      <defs>
        <linearGradient id="p" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${ROYAL}"/>
          <stop offset="1" stop-color="${NAVY_DEEP}"/>
        </linearGradient>
      </defs>
      <rect width="${PHOTO_SIZE}" height="${PHOTO_SIZE}" rx="28" fill="url(#p)"/>
      <circle cx="300" cy="270" r="116" fill="none" stroke="${accent}" stroke-opacity=".42" stroke-width="3"/>
      <circle cx="300" cy="270" r="86" fill="none" stroke="#ffffff" stroke-opacity=".14" stroke-width="2"/>
      <text x="300" y="316" text-anchor="middle" font-family="sans-serif" font-size="166" font-weight="700" fill="${accent}">${label}</text>
      <text x="300" y="466" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="700" letter-spacing="8" fill="${SOFT_WHITE}">NIFES FUTMINNA</text>
    </svg>`),
  )
    .png()
    .toBuffer();
}

function backgroundSvg(settings: BirthdayTemplateSettings): string {
  const accent = settings.accent;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0" stop-color="${NAVY}"/>
        <stop offset="0.55" stop-color="#081b3b"/>
        <stop offset="1" stop-color="${NAVY_DEEP}"/>
      </linearGradient>
      <radialGradient id="blueGlow" cx="0.82" cy="0.14" r="0.6">
        <stop offset="0" stop-color="${ROYAL_LIGHT}" stop-opacity=".38"/>
        <stop offset="1" stop-color="${ROYAL_LIGHT}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="goldGlow" cx="0.12" cy="0.86" r="0.48">
        <stop offset="0" stop-color="${accent}" stop-opacity=".14"/>
        <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
      <pattern id="grain" width="7" height="7" patternUnits="userSpaceOnUse">
        <circle cx="1" cy="1" r=".7" fill="#ffffff" fill-opacity=".035"/>
      </pattern>
    </defs>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#blueGlow)"/>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#goldGlow)"/>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#grain)"/>

    <path d="M-80 250 C 170 70, 390 100, 610 310" fill="none" stroke="${ROYAL_LIGHT}" stroke-opacity=".28" stroke-width="2"/>
    <path d="M-110 330 C 180 130, 430 170, 690 390" fill="none" stroke="#ffffff" stroke-opacity=".08" stroke-width="1.5"/>
    <path d="M1160 1010 C 880 1160, 620 1110, 410 900" fill="none" stroke="${accent}" stroke-opacity=".20" stroke-width="2"/>
    <path d="M1110 1090 C 850 1230, 600 1160, 360 940" fill="none" stroke="${ROYAL_LIGHT}" stroke-opacity=".24" stroke-width="1.5"/>

    <circle cx="986" cy="176" r="224" fill="none" stroke="${accent}" stroke-opacity=".16" stroke-width="2"/>
    <circle cx="986" cy="176" r="166" fill="none" stroke="#ffffff" stroke-opacity=".07" stroke-width="1.5"/>
    <circle cx="92" cy="1160" r="236" fill="none" stroke="${ROYAL_LIGHT}" stroke-opacity=".26" stroke-width="2"/>
    <circle cx="92" cy="1160" r="174" fill="none" stroke="${accent}" stroke-opacity=".10" stroke-width="1.5"/>

    <rect x="42" y="42" width="996" height="1266" rx="30" fill="none" stroke="#ffffff" stroke-opacity=".10" stroke-width="1.5"/>
    <rect x="60" y="56" width="92" height="92" rx="20" fill="#ffffff"/>
    <rect x="278" y="174" width="560" height="560" rx="36" fill="${ROYAL}" fill-opacity=".72"/>
    <rect x="260" y="156" width="560" height="560" rx="38" fill="none" stroke="${accent}" stroke-width="6"/>
    <rect x="270" y="166" width="540" height="540" rx="28" fill="none" stroke="#ffffff" stroke-opacity=".32" stroke-width="2"/>
    <rect x="500" y="748" width="80" height="3" rx="1.5" fill="${accent}"/>

    <g fill="${accent}" fill-opacity=".75">
      <rect x="124" y="330" width="7" height="7" rx="1" transform="rotate(22 124 330)"/>
      <rect x="914" y="612" width="6" height="6" rx="1" transform="rotate(-18 914 612)"/>
      <rect x="152" y="884" width="5" height="5" rx="1" transform="rotate(35 152 884)"/>
      <circle cx="958" cy="852" r="3.5"/>
      <circle cx="126" cy="726" r="3"/>
      <circle cx="892" cy="1050" r="3"/>
    </g>
    <g fill="${SOFT_WHITE}" fill-opacity=".38">
      <circle cx="204" cy="214" r="2.5"/>
      <circle cx="880" cy="292" r="2"/>
      <circle cx="964" cy="480" r="2.5"/>
      <circle cx="172" cy="1080" r="2"/>
      <circle cx="842" cy="1190" r="2"/>
    </g>
    <path d="M72 1268 H1008" stroke="#ffffff" stroke-opacity=".10" stroke-width="1"/>
    <path d="M72 1268 H300" stroke="${accent}" stroke-opacity=".55" stroke-width="1.5"/>
  </svg>`;
}

function overlaySvg(member: FlyerMember, settings: BirthdayTemplateSettings): string {
  const name = nameLayout(member.name);
  const details = truncate(
    [member.campusKey, member.familyName, member.unitNames.join(" / ")].filter(Boolean).join("  •  "),
    74,
  );
  const message = wrapWords(settings.message, 58, 3);
  const nameStart = 918;
  const lineHeight = Math.round(name.size * 1.0);
  const nameLines = name.lines
    .map((line, index) => `<tspan x="540" dy="${index === 0 ? 0 : lineHeight}">${xml(line)}</tspan>`)
    .join("");
  const messageStart = nameStart + lineHeight * (name.lines.length - 1) + 58;
  const messageLines = message
    .map((line, index) => `<tspan x="540" dy="${index === 0 ? 0 : 36}">${xml(line)}</tspan>`)
    .join("");
  const metaStart = messageStart + 36 * (message.length - 1) + 48;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <defs>
      <style>
        @font-face { font-family: "NIFESBold"; src: url(data:font/ttf;base64,${BIRTHDAY_FONT_BOLD}) format("truetype"); }
        @font-face { font-family: "NIFESRegular"; src: url(data:font/ttf;base64,${BIRTHDAY_FONT_REGULAR}) format("truetype"); }
        .bold { font-family: "NIFESBold", "DejaVu Sans", sans-serif; }
        .regular { font-family: "NIFESRegular", "DejaVu Sans", sans-serif; }
      </style>
    </defs>

    <text x="172" y="94" class="bold" font-size="30" letter-spacing="1.2" fill="${WHITE}">NIFES FUTMINNA</text>
    <text x="172" y="120" class="bold" font-size="14" letter-spacing="4.2" fill="${settings.accent}">${xml(settings.chapter.toUpperCase())}</text>
    <text x="172" y="136" class="regular" font-size="13" letter-spacing=".4" fill="${SOFT_WHITE}" fill-opacity=".78">Nigeria Fellowship of Evangelical Students</text>
    <text x="1018" y="92" text-anchor="end" class="bold" font-size="13" letter-spacing="3.2" fill="${settings.accent}">CELEBRATING YOU</text>
    <text x="1018" y="118" text-anchor="end" class="regular" font-size="16" fill="${SOFT_WHITE}" fill-opacity=".82">${xml(member.campusKey)} CAMPUS</text>

    <text x="540" y="776" text-anchor="middle" class="bold" font-size="20" letter-spacing="6" fill="${settings.accent}">${xml(settings.eyebrow.toUpperCase())}</text>
    <text x="540" y="830" text-anchor="middle" class="bold" font-size="62" letter-spacing="1.4" fill="${WHITE}">${xml(settings.greeting.toUpperCase())}</text>
    <text x="540" y="${nameStart}" text-anchor="middle" class="bold" font-size="${name.size}" fill="${WHITE}">${nameLines}</text>
    <text x="540" y="${messageStart}" text-anchor="middle" class="regular" font-size="28" fill="${SOFT_WHITE}" fill-opacity=".9">${messageLines}</text>
    ${member.designation ? `<text x="540" y="${metaStart}" text-anchor="middle" class="bold" font-size="19" letter-spacing="2.6" fill="${settings.accent}">${xml(member.designation.toUpperCase())}</text>` : ""}
    <text x="540" y="${member.designation ? metaStart + 32 : metaStart}" text-anchor="middle" class="regular" font-size="21" fill="${SOFT_WHITE}" fill-opacity=".82">${xml(details)}</text>

    <text x="540" y="1298" text-anchor="middle" class="bold" font-size="18" letter-spacing="3.2" fill="${WHITE}">${xml(settings.footer)}</text>
    <text x="540" y="1328" text-anchor="middle" class="regular" font-size="16" letter-spacing="2" fill="${SOFT_WHITE}" fill-opacity=".72">nifesfutminna.com.ng  •  GIDAN KWANO  •  BOSSO</text>
  </svg>`;
}

export async function renderBirthdayFlyer(input: RenderBirthdayFlyerInput): Promise<RenderedBirthdayFlyer> {
  const settings = normalizeBirthdayTemplateSettings(input.template);
  const format = input.format ?? "jpeg";
  const photo = await photoPanel(input.photo, input.member, settings.accent);
  const logo = input.logo
    ? await sharp(input.logo).resize(64, 64, { fit: "contain" }).png().toBuffer().catch(() => null)
    : null;

  const layers: Array<{ input: Buffer; left: number; top: number }> = [
    { input: photo, left: 270, top: 166 },
    { input: Buffer.from(overlaySvg(input.member, settings)), left: 0, top: 0 },
  ];
  if (logo) layers.splice(1, 0, { input: logo, left: 74, top: 70 });

  const composed = sharp(Buffer.from(backgroundSvg(settings))).composite(layers);
  const buffer = format === "png"
    ? await composed.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer()
    : await composed.jpeg({ quality: 94, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer();

  return {
    buffer,
    mimeType: format === "png" ? "image/png" : "image/jpeg",
    width: WIDTH,
    height: HEIGHT,
    fileName: birthdayFlyerFileName(input.member.name, new Date().getUTCFullYear(), format === "png" ? "png" : "jpg"),
  };
}
