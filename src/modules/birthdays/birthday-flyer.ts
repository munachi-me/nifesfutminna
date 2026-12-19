import sharp from "sharp";
import { BIRTHDAY_FONT_BOLD, BIRTHDAY_FONT_REGULAR } from "./birthday-fonts";

export interface BirthdayTemplateSettings {
  eyebrow: string;
  greeting: string;
  message: string;
  footer: string;
  accent: string;
}

export const DEFAULT_BIRTHDAY_TEMPLATE: BirthdayTemplateSettings = {
  eyebrow: "NIFES FUTMINNA CELEBRATES",
  greeting: "HAPPY BIRTHDAY",
  message: "May this new year be filled with grace, strength and joy.",
  footer: "One fellowship · two campuses",
  accent: "#e91e8c",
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
}

export interface RenderBirthdayFlyerInput {
  member: FlyerMember;
  template: BirthdayTemplateSettings;
  photo: Buffer | null;
  logo?: Buffer | null;
}

export interface RenderedBirthdayFlyer {
  buffer: Buffer;
  mimeType: "image/jpeg";
  width: 1080;
  height: 1350;
  fileName: string;
}

const WIDTH = 1080;
const HEIGHT = 1350;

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

export function normalizeBirthdayTemplateSettings(value: unknown): BirthdayTemplateSettings {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const accent = typeof raw.accent === "string" && /^#[0-9a-f]{6}$/i.test(raw.accent) ? raw.accent : DEFAULT_BIRTHDAY_TEMPLATE.accent;
  return {
    eyebrow: clean(raw.eyebrow, DEFAULT_BIRTHDAY_TEMPLATE.eyebrow, 48),
    greeting: clean(raw.greeting, DEFAULT_BIRTHDAY_TEMPLATE.greeting, 40),
    message: clean(raw.message, DEFAULT_BIRTHDAY_TEMPLATE.message, 180),
    footer: clean(raw.footer, DEFAULT_BIRTHDAY_TEMPLATE.footer, 72),
    accent,
  };
}

export function birthdayFlyerFileName(name: string, year: number): string {
  const safeName = name
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "Member";
  return `NIFES-Birthday-${safeName}-${year}.jpg`;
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
    templateVersion,
    settings.eyebrow,
    settings.greeting,
    settings.message,
    settings.footer,
    settings.accent,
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
  const size = length > 44 ? 50 : length > 34 ? 58 : length > 25 ? 68 : 82;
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
        `<svg xmlns="http://www.w3.org/2000/svg" width="680" height="680"><rect width="680" height="680" rx="38" fill="white"/></svg>`,
      );
      return await sharp(photo)
        .rotate()
        .resize(680, 680, { fit: "cover", position: "north" })
        .composite([{ input: rounded, blend: "dest-in" }])
        .png()
        .toBuffer();
    } catch {
      // Fall through to the initials panel.
    }
  }

  const label = xml(initials(member.name));
  return sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="680" height="680">
      <defs>
        <linearGradient id="p" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#211d2e"/>
          <stop offset="1" stop-color="#12101a"/>
        </linearGradient>
      </defs>
      <rect width="680" height="680" rx="38" fill="url(#p)"/>
      <circle cx="340" cy="320" r="122" fill="none" stroke="${accent}" stroke-opacity=".28" stroke-width="2"/>
      <text x="340" y="366" text-anchor="middle" font-family="sans-serif" font-size="184" font-weight="700" fill="${accent}" fill-opacity=".82">${label}</text>
      <text x="340" y="542" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="600" letter-spacing="8" fill="#bdb5c8">NIFES FUTMINNA</text>
    </svg>`),
  )
    .png()
    .toBuffer();
}

function backgroundSvg(accent: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0.75" y2="1">
        <stop offset="0" stop-color="#0d0b12"/>
        <stop offset="0.58" stop-color="#11101a"/>
        <stop offset="1" stop-color="#171221"/>
      </linearGradient>
      <radialGradient id="glow" cx="0.5" cy="0.18" r="0.62">
        <stop offset="0" stop-color="${accent}" stop-opacity=".26"/>
        <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glow)"/>
    <circle cx="980" cy="120" r="220" fill="none" stroke="${accent}" stroke-opacity=".14" stroke-width="2"/>
    <circle cx="980" cy="120" r="160" fill="none" stroke="#ffffff" stroke-opacity=".06" stroke-width="2"/>
    <circle cx="90" cy="1260" r="190" fill="none" stroke="${accent}" stroke-opacity=".12" stroke-width="2"/>
    <rect x="64" y="48" width="952" height="1284" rx="34" fill="none" stroke="#ffffff" stroke-opacity=".10" stroke-width="2"/>
    <rect x="64" y="1270" width="952" height="2" fill="${accent}" fill-opacity=".55"/>
  </svg>`;
}

function overlaySvg(member: FlyerMember, settings: BirthdayTemplateSettings): string {
  const name = nameLayout(member.name);
  const meta = truncate(
    [member.campusKey, member.familyName, member.unitNames.join(", ")].filter(Boolean).join("  •  "),
    72,
  );
  const message = wrapWords(settings.message, 54, 2);
  const nameStart = 1010 + Math.max(0, 3 - name.lines.length) * 20;
  const lineHeight = Math.round(name.size * 1.04);
  const nameLines = name.lines
    .map((line, index) => `<tspan x="540" dy="${index === 0 ? 0 : lineHeight}">${xml(line)}</tspan>`)
    .join("");
  const messageStart = nameStart + lineHeight * (name.lines.length - 1) + 58;
  const messageLines = message
    .map((line, index) => `<tspan x="540" dy="${index === 0 ? 0 : 42}">${xml(line)}</tspan>`)
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <defs>
      <style>
        @font-face { font-family: "NIFESBold"; src: url(data:font/ttf;base64,${BIRTHDAY_FONT_BOLD}) format("truetype"); }
        @font-face { font-family: "NIFESRegular"; src: url(data:font/ttf;base64,${BIRTHDAY_FONT_REGULAR}) format("truetype"); }
        .bold { font-family: "NIFESBold", "DejaVu Sans", sans-serif; }
        .regular { font-family: "NIFESRegular", "DejaVu Sans", sans-serif; }
      </style>
    </defs>
    <text x="194" y="102" class="bold" font-size="31" letter-spacing="1.5" fill="#ffffff">NIFES FUTMINNA</text>
    <text x="194" y="132" class="bold" font-size="15" letter-spacing="4.5" fill="#b9afc4">GIDAN KWANO  ·  BOSSO</text>
    <rect x="200" y="170" width="680" height="680" rx="38" fill="none" stroke="${settings.accent}" stroke-width="7"/>
    <rect x="212" y="182" width="656" height="656" rx="30" fill="none" stroke="#ffffff" stroke-opacity=".28" stroke-width="2"/>

    <text x="540" y="905" text-anchor="middle" class="bold" font-size="20" letter-spacing="6" fill="${settings.accent}">${xml(settings.eyebrow)}</text>
    <text x="540" y="945" text-anchor="middle" class="bold" font-size="34" letter-spacing="2.5" fill="#ffffff">${xml(settings.greeting)}</text>
    <text x="540" y="${nameStart}" text-anchor="middle" class="bold" font-size="${name.size}" fill="#ffffff">${nameLines}</text>
    <text x="540" y="${messageStart}" text-anchor="middle" class="regular" font-size="30" fill="#e7e0ee">${messageLines}</text>
    <text x="540" y="${messageStart + 42 * (message.length - 1) + 46}" text-anchor="middle" class="bold" font-size="20" letter-spacing="3" fill="#c6bccf">${xml(meta)}</text>

    <text x="540" y="1300" text-anchor="middle" class="bold" font-size="20" letter-spacing="5" fill="#f5eef8">${xml(settings.footer)}</text>
    <text x="540" y="1325" text-anchor="middle" class="regular" font-size="17" letter-spacing="2" fill="#a99faf">GIDAN KWANO  ·  BOSSO</text>
  </svg>`;
}

export async function renderBirthdayFlyer(input: RenderBirthdayFlyerInput): Promise<RenderedBirthdayFlyer> {
  const settings = normalizeBirthdayTemplateSettings(input.template);
  const photo = await photoPanel(input.photo, input.member, settings.accent);
  const logo = input.logo
    ? await sharp(input.logo).resize(86, 86, { fit: "contain" }).png().toBuffer().catch(() => null)
    : null;

  const layers: Array<{ input: Buffer; left: number; top: number }> = [
    { input: photo, left: 200, top: 170 },
    { input: Buffer.from(overlaySvg(input.member, settings)), left: 0, top: 0 },
  ];
  if (logo) layers.splice(1, 0, { input: logo, left: 84, top: 66 });

  const composed = await sharp(Buffer.from(backgroundSvg(settings.accent)))
    .composite(layers)
    .jpeg({ quality: 92, chromaSubsampling: "4:4:4", mozjpeg: true })
    .toBuffer();

  return {
    buffer: composed,
    mimeType: "image/jpeg",
    width: WIDTH,
    height: HEIGHT,
    fileName: birthdayFlyerFileName(input.member.name, new Date().getUTCFullYear()),
  };
}
