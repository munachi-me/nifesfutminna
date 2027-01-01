import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { BirthdayFlyerStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { can, type Actor } from "@/lib/rbac/authorize";
import { designationPriority } from "@/lib/rbac/designations";
import { displayUserTag } from "@/lib/rbac/tag-display";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import { recordAudit } from "@/modules/audit/audit.service";
import { deleteSystemFile, uploadGeneratedFile } from "@/modules/files/files.service";
import { getStorageProvider, isStorageConfigured } from "@/lib/storage";
import {
  addDays,
  birthdayCandidatesForDate,
  birthdayMatchesDate,
  compareDates,
  effectiveBirthdayForYear,
  formatBirthdayShort,
  isValidBirthday,
  nextBirthdayOccurrence,
  todayInLagos,
  type Birthday,
  type CalendarDate,
} from "./birthday.rules";
import {
  DEFAULT_BIRTHDAY_TEMPLATE,
  birthdayFlyerFileName,
  birthdayFlyerTemplateKey,
  birthdayProfileHash,
  normalizeBirthdayTemplateSettings,
  type BirthdayTemplateSettings,
  type FlyerMember,
} from "./birthday-flyer";
import type { BirthdayMember, BirthdayView } from "./birthday.service";
import { renderBirthdayFlyer } from "./flyer/render";
import {
  flyerTemplateUnavailableMessage,
  hasUsableFlyerTemplate,
  selectFlyerTemplate,
} from "./flyer/template-registry";
import { computeFlyerExpiry, isFlyerLive } from "./birthday-flyer-retention";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { getAdminBirthdayView } from "./birthday.service";

const CELEBRATION_USER_SELECT = {
  id: true,
  name: true,
  photoFileId: true,
  gender: true,
  campusId: true,
  academicLevel: true,
  birthdayDay: true,
  birthdayMonth: true,
  birthdayVisible: true,
  birthdayPublic: true,
  status: true,
  anonymizedAt: true,
  campus: { select: { key: true, name: true } },
  unitMemberships: {
    where: { status: "ACTIVE" as const },
    select: { unitId: true, unit: { select: { name: true } } },
  },
  familyMemberships: {
    where: { status: "ACTIVE" as const },
    select: {
      familyId: true,
      family: {
        select: {
          academicLevel: true,
          identity: { select: { name: true } },
        },
      },
    },
    orderBy: { joinedAt: "asc" as const },
    take: 1,
  },
  tags: {
    select: {
      effectiveUntil: true,
      tag: { select: { key: true, name: true } },
      campus: { select: { key: true } },
      unit: { select: { name: true, headDesignation: true } },
      family: { select: { academicLevel: true, identity: { select: { name: true } } } },
    },
    orderBy: { effectiveFrom: "desc" as const },
  },
} satisfies Prisma.UserSelect;

type CelebrationRow = Prisma.UserGetPayload<{ select: typeof CELEBRATION_USER_SELECT }>;

export interface BirthdayCelebration {
  occurrenceId: string;
  memberId: string;
  name: string;
  firstName: string;
  photoUrl: string | null;
  campusName: string;
  familyName: string | null;
  unitNames: string[];
  designation: string | null;
  message: string;
  chapter: string;
  accent: string;
  year: number;
  flyerStatus: BirthdayFlyerStatus;
  flyerAvailable: boolean;
  templateAvailable: boolean;
  templateMessage: string | null;
  previewUrl: string;
  downloadUrl: string;
  jpgDownloadUrl: string;
  pngDownloadUrl: string;
  shareUrl: string | null;
  publicHref: string | null;
}

export interface PublicBirthdayCelebrant {
  id: string;
  occurrenceId: string | null;
  name: string;
  photoUrl: string;
  campusKey: string;
  familyName: string | null;
  unitNames: string[];
  dateLabel: string;
  designation: string | null;
  flyerAvailable: boolean;
  publicHref: string | null;
}

export interface PublicBirthdayGroup {
  date: string;
  label: string;
  members: PublicBirthdayCelebrant[];
}

export interface PublicBirthdayView {
  today: PublicBirthdayCelebrant[];
  upcoming: PublicBirthdayGroup[];
}

export interface AdminBirthdayOccurrenceSummary {
  id: string;
  flyerStatus: BirthdayFlyerStatus;
  flyerError: string | null;
  flyerFileId: string | null;
  publishedAt: Date | null;
  excludedAt: Date | null;
  excludedReason: string | null;
  generatedAt: Date | null;
  flyerTemplateVersion: number | null;
}

export interface AdminBirthdayRecord {
  member: BirthdayMember;
  birthdayPublic: boolean;
  occurrence: AdminBirthdayOccurrenceSummary | null;
}

export interface AdminBirthdayManagementView extends BirthdayView {
  records: AdminBirthdayRecord[];
  stats: {
    publishedThisMonth: number;
    ready: number;
    pending: number;
    failed: number;
    excluded: number;
  };
}

function birthdayOf(row: { birthdayDay: number | null; birthdayMonth: number | null }): Birthday | null {
  if (row.birthdayDay === null || row.birthdayMonth === null) return null;
  return isValidBirthday(row.birthdayDay, row.birthdayMonth)
    ? { day: row.birthdayDay, month: row.birthdayMonth }
    : null;
}

function flyerEligible(row: CelebrationRow): boolean {
  return Boolean(row.status === "ACTIVE" && !row.anonymizedAt && row.campusId && birthdayOf(row));
}

function eligibleForPublication(row: CelebrationRow): boolean {
  return Boolean(flyerEligible(row) && row.birthdayVisible && row.birthdayPublic);
}

function publicDesignation(row: CelebrationRow, now = new Date()): string | null {
  const active = row.tags
    .filter((tag) => !tag.effectiveUntil || tag.effectiveUntil > now)
    .sort((a, b) => designationPriority(a.tag.key) - designationPriority(b.tag.key));
  return active[0] ? displayUserTag(active[0]) : null;
}

function flyerMember(row: CelebrationRow): FlyerMember | null {
  const birthday = birthdayOf(row);
  if (!birthday || !row.campusId || !row.campus?.key) return null;
  const family = row.familyMemberships[0]?.family;
  return {
    id: row.id,
    name: row.name,
    photoFileId: row.photoFileId,
    campusKey: row.campus.key,
    campusName: row.campus.name,
    familyName: family?.identity.name ?? null,
    unitNames: row.unitMemberships.map((membership) => membership.unit.name).sort(),
    academicLevel: row.academicLevel,
    designation: publicDesignation(row),
  };
}

function publicCelebrant(row: CelebrationRow, occurrenceId: string | null, dateLabel: string, flyerAvailable: boolean): PublicBirthdayCelebrant {
  const member = flyerMember(row);
  return {
    id: row.id,
    occurrenceId,
    name: row.name,
    photoUrl: `/api/members/${row.id}/photo`,
    campusKey: row.campus?.key ?? "",
    familyName: member?.familyName ?? null,
    unitNames: member?.unitNames ?? [],
    dateLabel,
    designation: member?.designation ?? null,
    flyerAvailable,
    publicHref: occurrenceId && flyerAvailable ? `/birthdays/${occurrenceId}` : null,
  };
}

function candidateWhere(candidates: Birthday[]): Prisma.UserWhereInput {
  return { OR: candidates.map((candidate) => ({ birthdayMonth: candidate.month, birthdayDay: candidate.day })) };
}

async function eligibleUsersForDate(date: CalendarDate): Promise<CelebrationRow[]> {
  return prisma.user.findMany({
    where: {
      status: "ACTIVE",
      anonymizedAt: null,
      campusId: { not: null },
      birthdayVisible: true,
      birthdayPublic: true,
      birthdayMonth: { not: null },
      birthdayDay: { not: null },
      ...candidateWhere(birthdayCandidatesForDate(date)),
    },
    select: CELEBRATION_USER_SELECT,
    orderBy: { name: "asc" },
  });
}

async function activeTemplate(): Promise<{ id: string; version: number; settings: BirthdayTemplateSettings }> {
  const template = await prisma.birthdayTemplate.findFirst({
    where: { isActive: true },
    orderBy: { version: "desc" },
  });
  if (template) {
    return { id: template.id, version: template.version, settings: normalizeBirthdayTemplateSettings(template.settings) };
  }
  const created = await prisma.birthdayTemplate
    .create({
      data: {
        version: 1,
        name: "Official NIFES birthday",
        settings: DEFAULT_BIRTHDAY_TEMPLATE as unknown as Prisma.InputJsonValue,
        isActive: true,
        activatedAt: new Date(),
      },
    })
    .catch(async () => prisma.birthdayTemplate.findFirstOrThrow({ where: { isActive: true }, orderBy: { version: "desc" } }));
  return { id: created.id, version: created.version, settings: normalizeBirthdayTemplateSettings(created.settings) };
}

async function loadPhoto(fileId: string | null): Promise<Buffer | null> {
  if (!fileId) return null;
  const file = await prisma.storedFile.findUnique({ where: { id: fileId } });
  if (!file) return null;
  try {
    let url: string | null = null;
    if (isStorageConfigured()) {
      const provider = getStorageProvider();
      url = file.visibility === "PUBLIC"
        ? provider.publicUrl(file.storageKey, file.resourceType as "image" | "raw", file.format, {
            width: 900,
            height: 900,
            crop: "fill",
            gravity: "face",
          })
        : provider.privateDownloadUrl(file.storageKey, file.resourceType as "image" | "raw");
    } else {
      url = file.secureUrl;
    }
    if (!url) return null;
    if (url.startsWith("/")) {
      return await readFile(path.join(process.cwd(), "public", url.replace(/^\/+/, "")));
    }
    const response = await fetch(url);
    if (!response.ok) return null;
    return Buffer.from(await response.arrayBuffer());
  } catch {
    return null;
  }
}

export async function ensureBirthdayOccurrence(userId: string, now = new Date()) {
  const row = await prisma.user.findUnique({ where: { id: userId }, select: CELEBRATION_USER_SELECT });
  if (!row) return null;
  const birthday = birthdayOf(row);
  if (!birthday) return null;

  const year = todayInLagos(now).year;
  const effective = effectiveBirthdayForYear(birthday, year);
  const existing = await prisma.birthdayOccurrence.findUnique({
    where: { userId_occurrenceYear: { userId, occurrenceYear: year } },
  });
  if (existing) {
    if (existing.occurrenceMonth !== effective.month || existing.occurrenceDay !== effective.day) {
      return prisma.birthdayOccurrence.update({
        where: { id: existing.id },
        data: {
          occurrenceMonth: effective.month,
          occurrenceDay: effective.day,
          flyerStatus: "PENDING",
          flyerError: null,
          flyerTemplateVersion: null,
          flyerProfileHash: null,
          publishedAt: null,
          popupShownAt: null,
          popupDismissedAt: null,
        },
      });
    }
    return existing;
  }

  return prisma.birthdayOccurrence
    .create({
      data: {
        userId,
        occurrenceYear: year,
        occurrenceMonth: effective.month,
        occurrenceDay: effective.day,
      },
    })
    .catch(() => prisma.birthdayOccurrence.findUnique({ where: { userId_occurrenceYear: { userId, occurrenceYear: year } } }));
}

async function unpublishOccurrence(occurrenceId: string, reason: string): Promise<void> {
  const occurrence = await prisma.birthdayOccurrence.findUnique({ where: { id: occurrenceId } });
  if (!occurrence) return;
  await prisma.birthdayOccurrence.update({
    where: { id: occurrenceId },
    data: { publishedAt: null, flyerStatus: "SKIPPED", flyerError: reason },
  });
  if (occurrence.flyerFileId) {
    const removed = await deleteSystemFile(occurrence.flyerFileId);
    if (removed) {
      await prisma.birthdayOccurrence.update({ where: { id: occurrenceId }, data: { flyerFileId: null } }).catch(() => undefined);
    }
  }
}

/** A changed name, photo or birthday makes the cached flyer stale. */
export async function invalidateBirthdayFlyersForUser(userId: string, reason: string): Promise<void> {
  const year = todayInLagos().year;
  const occurrence = await prisma.birthdayOccurrence.findUnique({
    where: { userId_occurrenceYear: { userId, occurrenceYear: year } },
  });
  if (!occurrence) return;
  await prisma.birthdayOccurrence.update({
    where: { id: occurrence.id },
    data: {
      flyerStatus: "PENDING",
      flyerError: reason,
      flyerTemplateVersion: null,
      flyerProfileHash: null,
      publishedAt: null,
    },
  });
}

export async function unpublishCurrentBirthdayForUser(userId: string, reason: string): Promise<void> {
  const year = todayInLagos().year;
  const occurrence = await prisma.birthdayOccurrence.findUnique({
    where: { userId_occurrenceYear: { userId, occurrenceYear: year } },
  });
  if (occurrence) await unpublishOccurrence(occurrence.id, reason);
}

type FlyerStage = "font" | "photo" | "template" | "render" | "storage";
type StagedError = Error & { flyerStage?: FlyerStage };

function markFlyerStage(error: unknown, stage: FlyerStage): StagedError {
  const staged: StagedError = error instanceof Error ? (error as StagedError) : new Error(String(error));
  staged.flyerStage = stage;
  return staged;
}

function flyerFailureStage(message: string): FlyerStage {
  if (message.startsWith("FONT_")) return "font";
  if (message.startsWith("PHOTO_") || message.includes("PROFILE_PHOTO")) return "photo";
  if (message.startsWith("TEMPLATE_")) return "template";
  if (message.includes("STORAGE") || message.startsWith("FILE_")) return "storage";
  return "render";
}

export interface PublishBirthdayResult {
  occurrenceId: string;
  status: BirthdayFlyerStatus;
  generated: boolean;
  error?: string;
}

export async function publishBirthdayOccurrence(
  occurrenceId: string,
  options: { force?: boolean; publish?: boolean } = {},
): Promise<PublishBirthdayResult> {
  const occurrence = await prisma.birthdayOccurrence.findUnique({
    where: { id: occurrenceId },
    include: { user: { select: CELEBRATION_USER_SELECT } },
  });
  if (!occurrence) return { occurrenceId, status: "FAILED", generated: false, error: "NOT_FOUND" };

  const row = occurrence.user;
  const publicEligible = eligibleForPublication(row);
  const shouldPublish = (options.publish ?? true) && publicEligible;
  if (!flyerEligible(row)) {
    await unpublishOccurrence(occurrenceId, "NOT_ELIGIBLE");
    return { occurrenceId, status: "SKIPPED", generated: false, error: "NOT_ELIGIBLE" };
  }
  if (!publicEligible && occurrence.publishedAt) {
    await prisma.birthdayOccurrence.update({ where: { id: occurrenceId }, data: { publishedAt: null } });
  }
  if (occurrence.excludedAt) {
    await unpublishOccurrence(occurrenceId, "EXCLUDED");
    return { occurrenceId, status: "SKIPPED", generated: false, error: "EXCLUDED" };
  }

  const member = flyerMember(row);
  if (!member) return { occurrenceId, status: "SKIPPED", generated: false, error: "INCOMPLETE_PROFILE" };

  // Use the exact month, otherwise the nearest preceding configured month with
  // calendar wraparound. The birthday's real day and month are still rendered.
  const selection = selectFlyerTemplate(occurrence.occurrenceMonth);
  if (!selection) {
    await prisma.birthdayOccurrence.update({
      where: { id: occurrenceId },
      data: { flyerStatus: "SKIPPED", flyerError: "TEMPLATE_UNAVAILABLE", publishedAt: null },
    });
    return { occurrenceId, status: "SKIPPED", generated: false, error: "TEMPLATE_UNAVAILABLE" };
  }

  const flyerConfig = selection.config;
  const template = await activeTemplate();
  const hash = createHash("sha256")
    .update(
      birthdayProfileHash(
        member,
        birthdayFlyerTemplateKey(selection, template.version, { day: occurrence.occurrenceDay, month: occurrence.occurrenceMonth }),
        template.settings,
      ),
    )
    .digest("hex");

  if (
    !options.force &&
    isFlyerLive(occurrence) &&
    occurrence.flyerTemplateVersion === template.version &&
    occurrence.flyerProfileHash === hash
  ) {
    if (shouldPublish && !occurrence.publishedAt) {
      await prisma.birthdayOccurrence.update({ where: { id: occurrenceId }, data: { publishedAt: new Date() } });
    }
    return { occurrenceId, status: "READY", generated: false };
  }

  // Per-member cap on real renders. Reuse of a live flyer never reaches this point.
  const generationLimit = checkRateLimit({
    key: rateLimitKey("birthday-flyer-generate", member.id),
    maxAttempts: 6,
    windowMs: 10 * 60_000,
  });
  if (!generationLimit.allowed) {
    return { occurrenceId, status: occurrence.flyerStatus, generated: false, error: "RATE_LIMITED" };
  }

  const claim = await prisma.birthdayOccurrence.updateMany({
    where: {
      id: occurrenceId,
      OR: [
        { flyerStatus: { not: "GENERATING" } },
        { updatedAt: { lt: new Date(Date.now() - 5 * 60 * 1000) } },
      ],
    },
    data: { flyerStatus: "GENERATING", flyerError: null },
  });
  if (claim.count === 0) {
    const current = await prisma.birthdayOccurrence.findUnique({ where: { id: occurrenceId } });
    return { occurrenceId, status: current?.flyerStatus ?? "GENERATING", generated: false, error: current?.flyerError ?? undefined };
  }

  try {
    const photo = await loadPhoto(row.photoFileId);
    if (!photo) throw new Error("MISSING_PROFILE_PHOTO");
    const rendered = await renderBirthdayFlyer({
      config: flyerConfig,
      content: {
        day: occurrence.occurrenceDay,
        month: occurrence.occurrenceMonth,
        name: member.name,
        familyName: member.familyName,
        message: template.settings.message,
      },
      photo,
      format: "png",
    });
    const file = await uploadGeneratedFile({
      name: birthdayFlyerFileName(row.name, occurrence.occurrenceYear, "png"),
      mimeType: "image/png",
      content: rendered.buffer,
      category: "BIRTHDAY_FLYER",
      ownerId: row.id,
      scopeCampusId: row.campusId,
      description: `Birthday flyer ${occurrence.occurrenceYear}`,
      visibility: publicEligible ? "PUBLIC" : "PRIVATE",
    }).catch((error: unknown) => {
      throw markFlyerStage(error, "storage");
    });
    const generatedAt = new Date();
    const oldFileId = occurrence.flyerFileId;
    await prisma.birthdayOccurrence.update({
      where: { id: occurrenceId },
      data: {
        flyerStatus: "READY",
        flyerError: null,
        flyerFileId: file.id,
        flyerTemplateVersion: template.version,
        flyerProfileHash: hash,
        generatedAt,
        flyerExpiresAt: computeFlyerExpiry(generatedAt),
        publishedAt: shouldPublish ? occurrence.publishedAt ?? new Date() : occurrence.publishedAt,
      },
    });
    if (oldFileId && oldFileId !== file.id) await deleteSystemFile(oldFileId);
    return { occurrenceId, status: "READY", generated: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "FLYER_GENERATION_FAILED";
    const safeMessage = message.includes("STORAGE_NOT_CONFIGURED") ? "STORAGE_NOT_CONFIGURED" : message.slice(0, 300);
    const stage = (error as StagedError).flyerStage ?? flyerFailureStage(safeMessage);
    console.error("[birthday-flyer] generation failed", { occurrenceId, stage, error: safeMessage });
    const hasPreviousFlyer = occurrence.flyerStatus === "READY" && Boolean(occurrence.flyerFileId);
    await prisma.birthdayOccurrence.update({
      where: { id: occurrenceId },
      data: {
        flyerStatus: hasPreviousFlyer ? "READY" : "FAILED",
        flyerError: safeMessage,
        publishedAt: hasPreviousFlyer ? occurrence.publishedAt : shouldPublish ? null : occurrence.publishedAt,
      },
    });
    return { occurrenceId, status: "FAILED", generated: false, error: safeMessage };
  }
}

export async function publishTodayBirthdays(now = new Date()) {
  const today = todayInLagos(now);
  const rows = await eligibleUsersForDate(today);
  let generated = 0;
  let failed = 0;
  for (const row of rows) {
    const occurrence = await ensureBirthdayOccurrence(row.id, now);
    if (!occurrence) continue;
    // Avoid hammering the storage provider on every public page view after a
    // transient failure; an administrator can still force a retry.
    if (occurrence.flyerStatus === "FAILED" && occurrence.updatedAt > new Date(now.getTime() - 5 * 60 * 1000)) continue;
    const result = await publishBirthdayOccurrence(occurrence.id);
    if (result.generated) generated += 1;
    if (result.status === "FAILED") failed += 1;
  }

  // A member may hide, opt out, graduate or become inactive after a flyer was
  // published. Remove the public record and asset rather than leaving a stale
  // public page behind.
  const year = today.year;
  const published = await prisma.birthdayOccurrence.findMany({
    where: { occurrenceYear: year, publishedAt: { not: null } },
    include: { user: { select: CELEBRATION_USER_SELECT } },
  });
  let unpublished = 0;
  for (const occurrence of published) {
    if (occurrence.excludedAt || !eligibleForPublication(occurrence.user)) {
      await unpublishOccurrence(occurrence.id, occurrence.excludedAt ? "EXCLUDED" : "NOT_ELIGIBLE");
      unpublished += 1;
    }
  }
  return { eligible: rows.length, generated, failed, unpublished };
}

export async function getOwnBirthdayCelebration(actor: Actor, now = new Date()): Promise<BirthdayCelebration | null> {
  if (!actor.id || actor.isSuperAdmin) return null;
  const row = await prisma.user.findUnique({ where: { id: actor.id }, select: CELEBRATION_USER_SELECT });
  if (!row) return null;
  const birthday = birthdayOf(row);
  const today = todayInLagos(now);
  if (!birthday || !birthdayMatchesDate(birthday, today)) return null;
  const occurrence = await ensureBirthdayOccurrence(actor.id, now);
  if (!occurrence) return null;
  const template = await activeTemplate();
  const member = flyerMember(row);
  const published = Boolean(occurrence.publishedAt) && eligibleForPublication(row);
  const flyerAvailable = isFlyerLive(occurrence);
  const templateAvailable = hasUsableFlyerTemplate();
  return {
    occurrenceId: occurrence.id,
    memberId: row.id,
    name: row.name,
    firstName: row.name.split(/\s+/).filter(Boolean)[0] ?? row.name,
    photoUrl: row.photoFileId ? `/api/members/${row.id}/photo` : null,
    campusName: row.campus?.name ?? "",
    familyName: member?.familyName ?? null,
    unitNames: member?.unitNames ?? [],
    designation: member?.designation ?? null,
    message: template.settings.message,
    chapter: template.settings.chapter,
    accent: template.settings.accent,
    year: occurrence.occurrenceYear,
    flyerStatus: occurrence.flyerStatus,
    flyerAvailable,
    templateAvailable,
    templateMessage: templateAvailable ? null : flyerTemplateUnavailableMessage(),
    previewUrl: `/api/birthdays/${occurrence.id}/flyer`,
    downloadUrl: `/api/birthdays/${occurrence.id}/flyer?download=1&format=jpg`,
    jpgDownloadUrl: `/api/birthdays/${occurrence.id}/flyer?download=1&format=jpg`,
    pngDownloadUrl: `/api/birthdays/${occurrence.id}/flyer?download=1&format=png`,
    shareUrl: flyerAvailable && published ? `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/birthdays/${occurrence.id}` : null,
    publicHref: flyerAvailable && published ? `/birthdays/${occurrence.id}` : null,
  };
}

export async function claimBirthdayPopup(actor: Actor, celebration: BirthdayCelebration | null, now = new Date()): Promise<BirthdayCelebration | null> {
  if (!celebration) return null;
  const occurrence = await prisma.birthdayOccurrence.findFirst({
    where: { id: celebration.occurrenceId, userId: actor.id, popupShownAt: null },
  });
  if (!occurrence) return null;
  const today = todayInLagos(now);
  if (occurrence.occurrenceMonth !== today.month || occurrence.occurrenceDay !== today.day) return null;
  const claimed = await prisma.birthdayOccurrence.updateMany({
    where: { id: occurrence.id, userId: actor.id, popupShownAt: null },
    data: { popupShownAt: now },
  });
  return claimed.count === 1 ? celebration : null;
}

export async function dismissBirthdayPopup(actor: Actor, occurrenceId: string): Promise<void> {
  await prisma.birthdayOccurrence.updateMany({
    where: { id: occurrenceId, userId: actor.id, popupDismissedAt: null },
    data: { popupDismissedAt: new Date() },
  });
}

export async function getPublicBirthdayView(now = new Date()): Promise<PublicBirthdayView> {
  const today = todayInLagos(now);
  await publishTodayBirthdays(now);

  const todayRows = await eligibleUsersForDate(today);
  const year = today.year;
  const todayOccurrences = await prisma.birthdayOccurrence.findMany({
    where: { occurrenceYear: year, userId: { in: todayRows.map((row) => row.id) } },
  });
  const byUser = new Map(todayOccurrences.map((occurrence) => [occurrence.userId, occurrence]));
  const todayCelebrants = todayRows.map((row) => {
    const occurrence = byUser.get(row.id);
    const flyerAvailable = Boolean(occurrence?.publishedAt && isFlyerLive(occurrence));
    return publicCelebrant(row, occurrence?.id ?? null, "Today", flyerAvailable);
  });

  const upcomingCandidates = new Map<string, Birthday>();
  for (let offset = 1; offset <= 45; offset += 1) {
    for (const candidate of birthdayCandidatesForDate(addDays(today, offset))) {
      upcomingCandidates.set(`${candidate.month}-${candidate.day}`, candidate);
    }
  }
  const upcomingRows = upcomingCandidates.size
    ? await prisma.user.findMany({
        where: {
          status: "ACTIVE",
          anonymizedAt: null,
          campusId: { not: null },
          birthdayVisible: true,
          birthdayPublic: true,
          birthdayMonth: { not: null },
          birthdayDay: { not: null },
          OR: [...upcomingCandidates.values()].map((candidate) => ({ birthdayMonth: candidate.month, birthdayDay: candidate.day })),
        },
        select: CELEBRATION_USER_SELECT,
        orderBy: { name: "asc" },
      })
    : [];

  const todayIds = new Set(todayRows.map((row) => row.id));
  const end = addDays(today, 45);
  const groups = new Map<string, PublicBirthdayGroup>();
  for (const row of upcomingRows) {
    if (todayIds.has(row.id)) continue;
    const birthday = birthdayOf(row);
    if (!birthday) continue;
    const occurrence = nextBirthdayOccurrence(birthday, today);
    if (compareDates(occurrence, today) <= 0 || compareDates(occurrence, end) > 0) continue;
    const key = `${occurrence.year}-${occurrence.month}-${occurrence.day}`;
    const group = groups.get(key) ?? {
      date: key,
      label: `${formatBirthdayShort({ day: occurrence.day, month: occurrence.month })}`,
      members: [],
    };
    group.members.push(publicCelebrant(row, null, group.label, false));
    groups.set(key, group);
  }

  return {
    today: todayCelebrants,
    upcoming: [...groups.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export async function getPublicBirthdayFlyer(occurrenceId: string) {
  const occurrence = await prisma.birthdayOccurrence.findUnique({
    where: { id: occurrenceId },
    include: { user: { select: CELEBRATION_USER_SELECT } },
  });
  if (!occurrence || !occurrence.publishedAt || occurrence.excludedAt || !eligibleForPublication(occurrence.user)) return null;
  const member = flyerMember(occurrence.user);
  if (!member) return null;

  // A direct public URL may be the first request after midnight. Use the same
  // guarded generation workflow instead of treating the expired asset as live.
  if (!isFlyerLive(occurrence)) {
    await publishBirthdayOccurrence(occurrence.id, { publish: true }).catch(() => undefined);
    const refreshed = await prisma.birthdayOccurrence.findUnique({
      where: { id: occurrence.id },
      include: { user: { select: CELEBRATION_USER_SELECT } },
    });
    if (refreshed) return { occurrence: refreshed, member, user: refreshed.user };
  }
  return { occurrence, member, user: occurrence.user };
}

export async function getBirthdayFlyerAccess(actor: Actor | null, occurrenceId: string) {
  const occurrence = await prisma.birthdayOccurrence.findUnique({
    where: { id: occurrenceId },
    include: { user: { select: CELEBRATION_USER_SELECT } },
  });
  if (!occurrence) return null;
  const isPublic = Boolean(occurrence.publishedAt && !occurrence.excludedAt && eligibleForPublication(occurrence.user));
  const isSelf = Boolean(actor && actor.id === occurrence.userId);
  const isAdmin = Boolean(actor && can(actor, "birthdays:manage", { campusId: occurrence.user.campusId }));
  if (!isPublic && !isSelf && !isAdmin) return null;

  if ((isPublic || isSelf || isAdmin) && !isFlyerLive(occurrence)) {
    await publishBirthdayOccurrence(occurrence.id, {
      publish: isPublic || (isSelf && eligibleForPublication(occurrence.user)),
    }).catch(() => undefined);
  }
  const refreshed = await prisma.birthdayOccurrence.findUnique({
    where: { id: occurrenceId },
    include: { user: { select: CELEBRATION_USER_SELECT }, flyerFile: true },
  });
  // Expired flyers are never served, even if the cleanup job has not removed them yet.
  if (!refreshed?.flyerFile || !isFlyerLive(refreshed)) return null;
  return { occurrence: refreshed, file: refreshed.flyerFile, isPublic };
}

export async function getAdminBirthdayManagementView(actor: Actor, now = new Date()): Promise<AdminBirthdayManagementView> {
  const view = await getAdminBirthdayView(actor, now);
  const members = [...view.today, ...view.week, ...view.month];
  const byId = new Map<string, BirthdayMember>();
  for (const member of members) byId.set(member.id, member);
  const year = todayInLagos(now).year;

  await Promise.all([...byId.values()].map((member) => ensureBirthdayOccurrence(member.id, now)));
  const occurrences = await prisma.birthdayOccurrence.findMany({
    where: { occurrenceYear: year, userId: { in: [...byId.keys()] } },
    include: { user: { select: { birthdayPublic: true } } },
  });
  const occurrenceByUser = new Map(occurrences.map((occurrence) => [occurrence.userId, occurrence]));
  const records = [...byId.values()].map((member) => {
    const occurrence = occurrenceByUser.get(member.id);
    return {
      member,
      birthdayPublic: occurrence?.user.birthdayPublic ?? true,
      occurrence: occurrence
        ? {
            id: occurrence.id,
            flyerStatus: occurrence.flyerStatus,
            flyerError: occurrence.flyerError,
            flyerFileId: occurrence.flyerFileId,
            publishedAt: occurrence.publishedAt,
            excludedAt: occurrence.excludedAt,
            excludedReason: occurrence.excludedReason,
            generatedAt: occurrence.generatedAt,
            flyerTemplateVersion: occurrence.flyerTemplateVersion,
          }
        : null,
    };
  });

  return {
    ...view,
    records,
    stats: {
      publishedThisMonth: occurrences.filter(
        (occurrence) => occurrence.publishedAt && occurrence.occurrenceMonth === todayInLagos(now).month,
      ).length,
      ready: occurrences.filter((occurrence) => occurrence.flyerStatus === "READY").length,
      pending: occurrences.filter((occurrence) => occurrence.flyerStatus === "PENDING" || occurrence.flyerStatus === "GENERATING").length,
      failed: occurrences.filter((occurrence) => occurrence.flyerStatus === "FAILED").length,
      excluded: occurrences.filter((occurrence) => occurrence.excludedAt).length,
    },
  };
}

export async function regenerateBirthdayFlyer(actor: Actor, occurrenceId: string) {
  const occurrence = await prisma.birthdayOccurrence.findUnique({
    where: { id: occurrenceId },
    include: { user: { select: { campusId: true } } },
  });
  if (!occurrence) return { ok: false as const, reason: "NOT_FOUND" };
  if (!can(actor, "birthdays:manage", { campusId: occurrence.user.campusId })) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  const result = await publishBirthdayOccurrence(occurrenceId, { force: true, publish: false });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "birthday.flyer.regenerate",
    entityType: "BirthdayOccurrence",
    entityId: occurrenceId,
    after: { status: result.status, error: result.error ?? null },
  });
  return result.status === "READY"
    ? { ok: true as const, status: result.status }
    : { ok: false as const, reason: result.error ?? result.status };
}

export async function generateBirthdayFlyerForMember(actor: Actor, userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { campusId: true } });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };
  if (!can(actor, "birthdays:manage", { campusId: user.campusId })) return { ok: false as const, reason: "FORBIDDEN" };
  const occurrence = await ensureBirthdayOccurrence(userId);
  if (!occurrence) return { ok: false as const, reason: "INCOMPLETE_PROFILE" };
  return regenerateBirthdayFlyer(actor, occurrence.id);
}

export async function setBirthdayPublication(actor: Actor, userId: string, isPublic: boolean, reason?: string | null) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, campusId: true, name: true } });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };
  if (!can(actor, "birthdays:manage", { campusId: user.campusId })) return { ok: false as const, reason: "FORBIDDEN" };

  await prisma.user.update({
    where: { id: userId },
    data: { birthdayPublic: isPublic, birthdayPublicUpdatedAt: new Date() },
  });
  if (!isPublic) {
    const year = todayInLagos().year;
    const occurrences = await prisma.birthdayOccurrence.findMany({ where: { userId, occurrenceYear: year } });
    for (const occurrence of occurrences) await unpublishOccurrence(occurrence.id, reason || "MEMBER_OPTED_OUT");
  }
  await recordAudit({
    ...actorAuditFields(actor),
    action: "birthday.publication.update",
    entityType: "User",
    entityId: userId,
    before: { birthdayPublic: !isPublic },
    after: { birthdayPublic: isPublic, reason: reason ?? null },
  });
  return { ok: true as const };
}

export async function setBirthdayOccurrenceExclusion(
  actor: Actor,
  occurrenceId: string,
  excluded: boolean,
  reason?: string | null,
) {
  const occurrence = await prisma.birthdayOccurrence.findUnique({
    where: { id: occurrenceId },
    include: { user: { select: { campusId: true } } },
  });
  if (!occurrence) return { ok: false as const, reason: "NOT_FOUND" };
  if (!can(actor, "birthdays:manage", { campusId: occurrence.user.campusId })) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  await prisma.birthdayOccurrence.update({
    where: { id: occurrenceId },
    data: {
      excludedAt: excluded ? new Date() : null,
      excludedReason: excluded ? reason || "Administrative visibility control" : null,
      ...(excluded ? { publishedAt: null, flyerStatus: "SKIPPED" as const, flyerError: "EXCLUDED" } : {}),
    },
  });
  if (excluded) await unpublishOccurrence(occurrenceId, reason || "EXCLUDED");
  await recordAudit({
    ...actorAuditFields(actor),
    action: excluded ? "birthday.publication.exclude" : "birthday.publication.restore",
    entityType: "BirthdayOccurrence",
    entityId: occurrenceId,
    after: { excluded, reason: reason ?? null },
  });
  return { ok: true as const };
}

export async function saveBirthdayTemplate(actor: Actor, input: unknown) {
  if (!can(actor, "birthdays:manage", { campusId: actor.campusId ?? undefined })) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  const settings = normalizeBirthdayTemplateSettings(input);
  const latest = await prisma.birthdayTemplate.findFirst({ orderBy: { version: "desc" }, select: { version: true } });
  const version = (latest?.version ?? 0) + 1;
  await prisma.$transaction(async (tx) => {
    await tx.birthdayTemplate.updateMany({ where: { isActive: true }, data: { isActive: false } });
    await tx.birthdayTemplate.create({
      data: {
        version,
        name: "Official NIFES birthday",
        settings: settings as unknown as Prisma.InputJsonValue,
        isActive: true,
        activatedAt: new Date(),
        createdById: actorUserId(actor),
      },
    });
    await tx.birthdayOccurrence.updateMany({
      data: { flyerStatus: "PENDING", flyerTemplateVersion: null, flyerProfileHash: null, flyerError: null },
    });
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "birthday.template.publish",
    entityType: "BirthdayTemplate",
    entityId: `version-${version}`,
    after: { version, settings },
  });
  return { ok: true as const, version };
}

export async function getBirthdayTemplateForAdmin(actor: Actor) {
  if (!can(actor, "birthdays:manage", { campusId: actor.campusId ?? undefined })) return null;
  return activeTemplate();
}
