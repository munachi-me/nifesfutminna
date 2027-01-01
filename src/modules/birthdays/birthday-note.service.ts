import { BirthdayNotePrivacy, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import { recordAudit } from "@/modules/audit/audit.service";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { notify } from "@/modules/notifications/services/notification.service";
import {
  birthdayCandidatesForDate,
  birthdayMatchesDate,
  isValidBirthday,
  todayInLagos,
  type Birthday,
} from "./birthday.rules";
import { lagosDateKey, nextLagosMidnight, startOfLagosDay } from "./calendar-expiry";
import {
  BIRTHDAY_NOTE_RATE_LIMIT,
  authorVisibleInTodayNotes,
  authorVisibleToCelebrant,
  birthdayNoteNotificationCopy,
  birthdayNoteNotificationDedupeKey,
  normalizeBirthdayNoteMessage,
  parseBirthdayNotePrivacy,
  todayNoteAuthorLabel,
  type BirthdayNotePrivacyMode,
} from "./birthday-note.rules";

const NOTE_INCLUDE = {
  recipient: {
    select: {
      id: true,
      name: true,
      campus: { select: { key: true, name: true } },
    },
  },
  sender: { select: { id: true, name: true } },
} satisfies Prisma.BirthdayNoteInclude;

type NoteRow = Prisma.BirthdayNoteGetPayload<{ include: typeof NOTE_INCLUDE }>;

export interface BirthdayNoteView {
  id: string;
  message: string;
  privacy: BirthdayNotePrivacyMode;
  createdAt: Date;
  expiresAt: Date;
  readAt: Date | null;
  senderName: string | null;
  authorLabel: string;
  recipientName: string;
  recipientCampusKey: string;
  recipientCampusName: string;
}

export interface TodayBirthdayNoteView extends BirthdayNoteView {
  recipientId: string;
}

export interface BirthdayNoteSummary {
  receivedUnread: number;
  receivedTotal: number;
  todayTotal: number;
}

export type SendBirthdayNoteResult =
  | { ok: true; noteId: string; duplicate: boolean }
  | {
      ok: false;
      reason:
        | "UNAUTHENTICATED"
        | "FORBIDDEN"
        | "RECIPIENT_NOT_FOUND"
        | "SELF_NOTE_NOT_ALLOWED"
        | "BIRTHDAY_NOT_TODAY"
        | "INVALID_PRIVACY"
        | "MESSAGE_REQUIRED"
        | "MESSAGE_TOO_LONG"
        | "INVALID_IDEMPOTENCY_KEY"
        | "RATE_LIMITED"
        | "SEND_FAILED";
      retryAfterMs?: number;
    };

export interface SendBirthdayNoteInput {
  recipientId: string;
  message: string;
  privacy: string;
  idempotencyKey?: string | null;
}

function birthdayOf(row: { birthdayDay: number | null; birthdayMonth: number | null }): Birthday | null {
  if (row.birthdayDay === null || row.birthdayMonth === null) return null;
  return isValidBirthday(row.birthdayDay, row.birthdayMonth)
    ? { day: row.birthdayDay, month: row.birthdayMonth }
    : null;
}

function recipientProjection(row: NoteRow) {
  return {
    recipientName: row.recipient.name,
    recipientCampusKey: row.recipient.campus?.key ?? "",
    recipientCampusName: row.recipient.campus?.name ?? "",
  };
}

function receivedProjection(row: NoteRow): BirthdayNoteView {
  const senderName = authorVisibleToCelebrant(row.privacy, row.sender.name);
  return {
    id: row.id,
    message: row.message,
    privacy: row.privacy,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    readAt: row.readAt,
    senderName,
    authorLabel: senderName ?? "Anonymous",
    ...recipientProjection(row),
  };
}

function todayProjection(row: NoteRow): TodayBirthdayNoteView {
  const senderName = authorVisibleInTodayNotes(row.privacy, row.sender.name);
  return {
    id: row.id,
    message: row.message,
    privacy: row.privacy,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    readAt: row.readAt,
    senderName,
    authorLabel: todayNoteAuthorLabel(row.privacy, row.sender.name),
    recipientId: row.recipientId,
    ...recipientProjection(row),
  };
}

function activeNoteWhere(now: Date): Prisma.BirthdayNoteWhereInput {
  return { expiresAt: { gt: now } };
}

async function todayCelebrantIds(now: Date): Promise<string[]> {
  const today = todayInLagos(now);
  const candidates = birthdayCandidatesForDate(today);
  const rows = await prisma.user.findMany({
    where: {
      status: "ACTIVE",
      anonymizedAt: null,
      birthdayMonth: { not: null },
      birthdayDay: { not: null },
      OR: candidates.map((candidate) => ({ birthdayMonth: candidate.month, birthdayDay: candidate.day })),
    },
    select: { id: true, birthdayDay: true, birthdayMonth: true },
  });
  return rows
    .filter((row) => {
      const birthday = birthdayOf(row);
      return birthday ? birthdayMatchesDate(birthday, today) : false;
    })
    .map((row) => row.id);
}

export async function getReceivedBirthdayNotes(actor: Actor, now = new Date()): Promise<BirthdayNoteView[]> {
  if (!actor.id || actor.isSuperAdmin) return [];
  const rows = await prisma.birthdayNote.findMany({
    where: { recipientId: actor.id, ...activeNoteWhere(now) },
    include: NOTE_INCLUDE,
    orderBy: { createdAt: "desc" },
  });
  return rows.map(receivedProjection);
}

export async function getTodayBirthdayNotes(actor: Actor, now = new Date()): Promise<TodayBirthdayNoteView[]> {
  if (!actor.id || actor.isSuperAdmin || actor.status !== "ACTIVE") return [];
  const recipientIds = await todayCelebrantIds(now);
  if (recipientIds.length === 0) return [];
  const rows = await prisma.birthdayNote.findMany({
    where: { recipientId: { in: recipientIds }, ...activeNoteWhere(now) },
    include: NOTE_INCLUDE,
    orderBy: { createdAt: "desc" },
  });
  return rows.map(todayProjection);
}

export async function getBirthdayNoteSummary(actor: Actor, now = new Date()): Promise<BirthdayNoteSummary> {
  if (!actor.id || actor.isSuperAdmin) return { receivedUnread: 0, receivedTotal: 0, todayTotal: 0 };
  const [receivedUnread, receivedTotal, recipientIds] = await Promise.all([
    prisma.birthdayNote.count({ where: { recipientId: actor.id, readAt: null, ...activeNoteWhere(now) } }),
    prisma.birthdayNote.count({ where: { recipientId: actor.id, ...activeNoteWhere(now) } }),
    todayCelebrantIds(now),
  ]);
  const todayTotal = recipientIds.length
    ? await prisma.birthdayNote.count({ where: { recipientId: { in: recipientIds }, ...activeNoteWhere(now) } })
    : 0;
  return { receivedUnread, receivedTotal, todayTotal };
}

/** The celebrant-only detail read. Other members and expired notes get no record. */
export async function getReceivedBirthdayNote(
  actor: Actor,
  noteId: string,
  now = new Date(),
): Promise<BirthdayNoteView | null> {
  if (!actor.id || actor.isSuperAdmin) return null;
  const row = await prisma.birthdayNote.findFirst({
    where: { id: noteId, recipientId: actor.id, ...activeNoteWhere(now) },
    include: NOTE_INCLUDE,
  });
  if (!row) return null;
  if (!row.readAt) {
    await prisma.birthdayNote.updateMany({
      where: { id: row.id, recipientId: actor.id, readAt: null, ...activeNoteWhere(now) },
      data: { readAt: now },
    });
  }
  return receivedProjection({ ...row, readAt: row.readAt ?? now });
}

function prismaErrorCode(error: unknown): string | null {
  return typeof error === "object" && error !== null && "code" in error ? String((error as { code?: unknown }).code ?? "") : null;
}

async function findIdempotentNote(senderId: string, recipientId: string, key: string): Promise<NoteRow | null> {
  const row = await prisma.birthdayNote.findUnique({ where: { idempotencyKey: key }, include: NOTE_INCLUDE });
  return row && row.senderId === senderId && row.recipientId === recipientId ? row : null;
}

/**
 * Sends one note. The sender/recipient/day count is checked inside a
 * serializable transaction so concurrent taps cannot exceed the daily cap.
 * Anonymous notes keep senderId for abuse handling but every returned
 * projection hides it.
 */
export async function sendBirthdayNote(
  actor: Actor,
  input: SendBirthdayNoteInput,
  now = new Date(),
): Promise<SendBirthdayNoteResult> {
  if (!actor.id || actor.isSuperAdmin || actor.status !== "ACTIVE") return { ok: false, reason: "UNAUTHENTICATED" };

  const privacy = parseBirthdayNotePrivacy(input.privacy);
  if (!privacy) return { ok: false, reason: "INVALID_PRIVACY" };
  const normalized = normalizeBirthdayNoteMessage(input.message);
  if (!normalized.ok) return { ok: false, reason: normalized.reason };

  const idempotencyKey = String(input.idempotencyKey ?? "").trim();
  if (idempotencyKey && !/^[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)) {
    return { ok: false, reason: "INVALID_IDEMPOTENCY_KEY" };
  }

  const [sender, recipient] = await Promise.all([
    prisma.user.findUnique({ where: { id: actor.id }, select: { name: true, status: true, anonymizedAt: true } }),
    prisma.user.findUnique({
      where: { id: input.recipientId },
      select: {
        id: true,
        name: true,
        status: true,
        anonymizedAt: true,
        birthdayDay: true,
        birthdayMonth: true,
      },
    }),
  ]);
  if (!sender || sender.status !== "ACTIVE" || sender.anonymizedAt) return { ok: false, reason: "UNAUTHENTICATED" };
  if (!recipient || recipient.status !== "ACTIVE" || recipient.anonymizedAt) {
    return { ok: false, reason: "RECIPIENT_NOT_FOUND" };
  }
  if (recipient.id === actor.id) return { ok: false, reason: "SELF_NOTE_NOT_ALLOWED" };
  const birthday = birthdayOf(recipient);
  if (!birthday || !birthdayMatchesDate(birthday, todayInLagos(now))) {
    return { ok: false, reason: "BIRTHDAY_NOT_TODAY" };
  }

  if (idempotencyKey) {
    const existing = await findIdempotentNote(actor.id, recipient.id, idempotencyKey);
    if (existing) return { ok: true, noteId: existing.id, duplicate: true };
  }

  const expiresAt = nextLagosMidnight(now);
  const dayStart = startOfLagosDay(now);
  const limiter = checkRateLimit({
    key: rateLimitKey("birthday-note", actor.id, recipient.id, lagosDateKey(now)),
    maxAttempts: BIRTHDAY_NOTE_RATE_LIMIT,
    windowMs: Math.max(1, expiresAt.getTime() - dayStart.getTime()),
    now: now.getTime(),
  });
  if (!limiter.allowed) {
    return { ok: false, reason: "RATE_LIMITED", retryAfterMs: limiter.retryAfterMs };
  }

  let note: NoteRow | null = null;
  for (let attempt = 0; attempt < 3 && !note; attempt += 1) {
    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const existingCount = await tx.birthdayNote.count({
            where: {
              senderId: actor.id,
              recipientId: recipient.id,
              createdAt: { gte: dayStart, lt: expiresAt },
            },
          });
          if (existingCount >= BIRTHDAY_NOTE_RATE_LIMIT) return { rateLimited: true as const, row: null };
          const row = await tx.birthdayNote.create({
            data: {
              recipientId: recipient.id,
              senderId: actor.id,
              message: normalized.message,
              privacy: privacy as BirthdayNotePrivacy,
              expiresAt,
              idempotencyKey: idempotencyKey || null,
            },
            include: NOTE_INCLUDE,
          });
          return { rateLimited: false as const, row };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      if (result.rateLimited) return { ok: false, reason: "RATE_LIMITED", retryAfterMs: 0 };
      note = result.row;
    } catch (error) {
      const code = prismaErrorCode(error);
      if (code === "P2034" && attempt < 2) continue;
      if (code === "P2002" && idempotencyKey) {
        const existing = await findIdempotentNote(actor.id, recipient.id, idempotencyKey);
        if (existing) return { ok: true, noteId: existing.id, duplicate: true };
      }
      return { ok: false, reason: "SEND_FAILED" };
    }
  }
  if (!note) return { ok: false, reason: "SEND_FAILED" };

  const copy = birthdayNoteNotificationCopy(privacy, sender.name);
  await notify({
    userId: recipient.id,
    title: copy.title,
    body: copy.body,
    category: "BIRTHDAY",
    context: "MEMBER",
    link: `/dashboard/birthday-notes/${note.id}`,
    email: false,
    expiresAt: note.expiresAt,
    birthdayNoteId: note.id,
    dedupeKey: birthdayNoteNotificationDedupeKey(note.id),
  }).catch((error) => {
    console.error("[birthday-note] notification failed", {
      noteId: note?.id,
      error: error instanceof Error ? error.message : "UNKNOWN",
    });
  });

  await recordAudit({
    actorType: "SYSTEM",
    actorLabel: "birthday-note",
    action: "birthday.note.send",
    entityType: "BirthdayNote",
    entityId: note.id,
    after: { privacy, recipientId: recipient.id },
  }).catch(() => undefined);

  return { ok: true, noteId: note.id, duplicate: false };
}

