import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import {
  getBirthdayNoteSummary,
  getReceivedBirthdayNote,
  getReceivedBirthdayNotes,
  getTodayBirthdayNotes,
  sendBirthdayNote,
} from "@/modules/birthdays/birthday-note.service";
import { runBirthdayNoteCleanup } from "@/modules/birthdays/birthday-note-cleanup.service";
import { nextLagosMidnight } from "@/modules/birthdays/calendar-expiry";
import { todayInLagos } from "@/modules/birthdays/birthday.rules";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const now = new Date("2026-12-28T12:00:00.000Z");
const today = todayInLagos(now);
const expiry = nextLagosMidnight(now);
const upcoming = today.day === 28 ? { day: 29, month: today.month } : { day: 29, month: today.month };

function actor(id: string, campusId: string, campusKey: "GK" | "BOSSO"): Actor {
  return { id, status: "ACTIVE", campusId, campusKey, assignments: [] };
}

suite("birthday notes, privacy and calendar-day expiry", () => {
  const createdUserIds: string[] = [];
  const noteIds: string[] = [];
  let gkCampusId = "";
  let bossoCampusId = "";
  let sender: Awaited<ReturnType<typeof createUser>>;
  let bossoSender: Awaited<ReturnType<typeof createUser>>;
  let celebrant: Awaited<ReturnType<typeof createUser>>;
  let bossoCelebrant: Awaited<ReturnType<typeof createUser>>;
  let otherMember: Awaited<ReturnType<typeof createUser>>;
  let upcomingMember: Awaited<ReturnType<typeof createUser>>;
  let rateSender: Awaited<ReturnType<typeof createUser>>;
  let rateCelebrant: Awaited<ReturnType<typeof createUser>>;
  let expirySender: Awaited<ReturnType<typeof createUser>>;
  let expiryCelebrant: Awaited<ReturnType<typeof createUser>>;

  async function createUser(input: {
    name: string;
    email: string;
    campusId: string;
    birthdayDay: number;
    birthdayMonth: number;
  }) {
    const user = await prisma.user.create({
      data: {
        ...input,
        status: "ACTIVE",
        emailVerified: true,
        gender: "MALE",
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  function remember(noteId: string): string {
    noteIds.push(noteId);
    return noteId;
  }

  beforeAll(async () => {
    const [gk, bosso] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
    ]);
    gkCampusId = gk.id;
    bossoCampusId = bosso.id;

    sender = await createUser({
      name: `QA Note Sender ${suffix}`,
      email: `qa-note-sender-${suffix}@example.com`,
      campusId: gkCampusId,
      birthdayDay: 3,
      birthdayMonth: 3,
    });
    bossoSender = await createUser({
      name: `QA Bosso Sender ${suffix}`,
      email: `qa-note-bosso-sender-${suffix}@example.com`,
      campusId: bossoCampusId,
      birthdayDay: 4,
      birthdayMonth: 4,
    });
    celebrant = await createUser({
      name: `QA Note Celebrant ${suffix}`,
      email: `qa-note-celebrant-${suffix}@example.com`,
      campusId: gkCampusId,
      birthdayDay: today.day,
      birthdayMonth: today.month,
    });
    bossoCelebrant = await createUser({
      name: `QA Bosso Celebrant ${suffix}`,
      email: `qa-note-bosso-celebrant-${suffix}@example.com`,
      campusId: bossoCampusId,
      birthdayDay: today.day,
      birthdayMonth: today.month,
    });
    otherMember = await createUser({
      name: `QA Other Member ${suffix}`,
      email: `qa-note-other-${suffix}@example.com`,
      campusId: gkCampusId,
      birthdayDay: 5,
      birthdayMonth: 5,
    });
    upcomingMember = await createUser({
      name: `QA Upcoming Member ${suffix}`,
      email: `qa-note-upcoming-${suffix}@example.com`,
      campusId: gkCampusId,
      birthdayDay: upcoming.day,
      birthdayMonth: upcoming.month,
    });
    rateSender = await createUser({
      name: `QA Rate Sender ${suffix}`,
      email: `qa-note-rate-sender-${suffix}@example.com`,
      campusId: gkCampusId,
      birthdayDay: 6,
      birthdayMonth: 6,
    });
    rateCelebrant = await createUser({
      name: `QA Rate Celebrant ${suffix}`,
      email: `qa-note-rate-celebrant-${suffix}@example.com`,
      campusId: gkCampusId,
      birthdayDay: today.day,
      birthdayMonth: today.month,
    });
    expirySender = await createUser({
      name: `QA Expiry Sender ${suffix}`,
      email: `qa-note-expiry-sender-${suffix}@example.com`,
      campusId: gkCampusId,
      birthdayDay: 7,
      birthdayMonth: 7,
    });
    expiryCelebrant = await createUser({
      name: `QA Expiry Celebrant ${suffix}`,
      email: `qa-note-expiry-celebrant-${suffix}@example.com`,
      campusId: gkCampusId,
      birthdayDay: today.day,
      birthdayMonth: today.month,
    });
  });

  afterAll(async () => {
    if (!gkCampusId) return;
    if (noteIds.length) {
      await prisma.auditLog.deleteMany({ where: { entityType: "BirthdayNote", entityId: { in: noteIds } } });
    }
    if (createdUserIds.length) {
      await prisma.notification.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  });

  it("sends a public note and keeps it readable only by the celebrant", async () => {
    const senderActor = actor(sender.id, gkCampusId, "GK");
    const celebrantActor = actor(celebrant.id, gkCampusId, "GK");
    const result = await sendBirthdayNote(
      senderActor,
      {
        recipientId: celebrant.id,
        message: "Happy birthday! Grace and joy this year.",
        privacy: "PUBLIC",
        idempotencyKey: `public-${suffix}-1`,
      },
      now,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    remember(result.noteId);

    const note = await prisma.birthdayNote.findUniqueOrThrow({ where: { id: result.noteId } });
    expect(note.expiresAt.toISOString()).toBe(expiry.toISOString());
    expect(note.senderId).toBe(sender.id);

    const received = await getReceivedBirthdayNotes(celebrantActor, now);
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({ senderName: sender.name, authorLabel: sender.name, privacy: "PUBLIC" });
    expect(await getReceivedBirthdayNote(celebrantActor, result.noteId, now)).not.toBeNull();
    expect(await getReceivedBirthdayNote(actor(otherMember.id, gkCampusId, "GK"), result.noteId, now)).toBeNull();
  });

  it("hides hidden-name and anonymous authors in Today's Notes while revealing named authors", async () => {
    const senderActor = actor(sender.id, gkCampusId, "GK");
    const celebrantActor = actor(celebrant.id, gkCampusId, "GK");
    const hidden = await sendBirthdayNote(
      senderActor,
      { recipientId: celebrant.id, message: "Hidden but warm.", privacy: "CELEBRANT_ONLY", idempotencyKey: `hidden-${suffix}-1` },
      now,
    );
    const anonymous = await sendBirthdayNote(
      senderActor,
      { recipientId: celebrant.id, message: "Anonymous encouragement.", privacy: "ANONYMOUS", idempotencyKey: `anon-${suffix}-1` },
      now,
    );
    expect(hidden.ok && anonymous.ok).toBe(true);
    if (!hidden.ok || !anonymous.ok) return;
    remember(hidden.noteId);
    remember(anonymous.noteId);

    const received = await getReceivedBirthdayNotes(celebrantActor, now);
    expect(received.find((note) => note.id === hidden.noteId)?.senderName).toBe(sender.name);
    expect(received.find((note) => note.id === anonymous.noteId)?.senderName).toBeNull();
    expect(received.find((note) => note.id === anonymous.noteId)?.authorLabel).toBe("Anonymous");

    const todayNotes = await getTodayBirthdayNotes(actor(otherMember.id, gkCampusId, "GK"), now);
    expect(todayNotes.find((note) => note.id === hidden.noteId)?.authorLabel).toBe("Name hidden");
    expect(todayNotes.find((note) => note.id === hidden.noteId)?.senderName).toBeNull();
    expect(todayNotes.find((note) => note.id === anonymous.noteId)?.authorLabel).toBe("Anonymous");
    expect(todayNotes.find((note) => note.id === anonymous.noteId)?.senderName).toBeNull();

    const notification = await prisma.notification.findUniqueOrThrow({ where: { dedupeKey: `birthday-note:${anonymous.noteId}` } });
    expect(notification.title).toBe("You received an anonymous birthday note");
    expect(notification.body).not.toContain(sender.name);
    expect(notification.birthdayNoteId).toBe(anonymous.noteId);
    expect(notification.expiresAt?.toISOString()).toBe(expiry.toISOString());
  });

  it("supports cross-campus notes and shows the recipient campus in Today's Notes", async () => {
    const result = await sendBirthdayNote(
      actor(bossoSender.id, bossoCampusId, "BOSSO"),
      { recipientId: celebrant.id, message: "Bosso is celebrating with you.", privacy: "PUBLIC", idempotencyKey: `cross-${suffix}-1` },
      now,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    remember(result.noteId);
    const todayNotes = await getTodayBirthdayNotes(actor(sender.id, gkCampusId, "GK"), now);
    expect(todayNotes.find((note) => note.id === result.noteId)).toMatchObject({
      recipientCampusKey: "GK",
      senderName: bossoSender.name,
    });

    const reverse = await sendBirthdayNote(
      actor(sender.id, gkCampusId, "GK"),
      { recipientId: bossoCelebrant.id, message: "From GK with love.", privacy: "PUBLIC", idempotencyKey: `cross-${suffix}-2` },
      now,
    );
    expect(reverse.ok).toBe(true);
    if (!reverse.ok) return;
    remember(reverse.noteId);
    const reverseToday = await getTodayBirthdayNotes(actor(sender.id, gkCampusId, "GK"), now);
    expect(reverseToday.find((note) => note.id === reverse.noteId)?.recipientCampusKey).toBe("BOSSO");
  });

  it("rejects self notes and members whose birthday is not today", async () => {
    const senderActor = actor(sender.id, gkCampusId, "GK");
    expect(
      await sendBirthdayNote(
        senderActor,
        { recipientId: sender.id, message: "Self note", privacy: "PUBLIC", idempotencyKey: `self-${suffix}-1` },
        now,
      ),
    ).toEqual({ ok: false, reason: "SELF_NOTE_NOT_ALLOWED" });
    expect(
      await sendBirthdayNote(
        senderActor,
        { recipientId: upcomingMember.id, message: "Too early", privacy: "PUBLIC", idempotencyKey: `upcoming-${suffix}-1` },
        now,
      ),
    ).toEqual({ ok: false, reason: "BIRTHDAY_NOT_TODAY" });
  });

  it("deduplicates repeated submissions and marks a received note read", async () => {
    const senderActor = actor(sender.id, gkCampusId, "GK");
    const celebrantActor = actor(celebrant.id, gkCampusId, "GK");
    const first = await sendBirthdayNote(
      senderActor,
      { recipientId: celebrant.id, message: "One idempotent note.", privacy: "PUBLIC", idempotencyKey: `idem-${suffix}-1` },
      now,
    );
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    remember(first.noteId);
    const duplicate = await sendBirthdayNote(
      senderActor,
      { recipientId: celebrant.id, message: "One idempotent note.", privacy: "PUBLIC", idempotencyKey: `idem-${suffix}-1` },
      now,
    );
    expect(duplicate).toEqual({ ok: true, noteId: first.noteId, duplicate: true });
    expect(await prisma.birthdayNote.count({ where: { idempotencyKey: `idem-${suffix}-1` } })).toBe(1);

    const summaryBefore = await getBirthdayNoteSummary(celebrantActor, now);
    expect(summaryBefore.receivedUnread).toBeGreaterThan(0);
    const detail = await getReceivedBirthdayNote(celebrantActor, first.noteId, now);
    expect(detail?.readAt).not.toBeNull();
    const summaryAfter = await getBirthdayNoteSummary(celebrantActor, now);
    expect(summaryAfter.receivedUnread).toBe(summaryBefore.receivedUnread - 1);
  });

  it("enforces five notes per sender, recipient and Lagos day", async () => {
    for (let index = 0; index < 5; index += 1) {
      const result = await sendBirthdayNote(
        actor(rateSender.id, gkCampusId, "GK"),
        {
          recipientId: rateCelebrant.id,
          message: `Rate note ${index}`,
          privacy: "PUBLIC",
          idempotencyKey: `rate-${suffix}-${index}`,
        },
        now,
      );
      expect(result.ok).toBe(true);
      if (result.ok) remember(result.noteId);
    }
    const blocked = await sendBirthdayNote(
      actor(rateSender.id, gkCampusId, "GK"),
      { recipientId: rateCelebrant.id, message: "Sixth note", privacy: "PUBLIC", idempotencyKey: `rate-${suffix}-6` },
      now,
    );
    expect(blocked).toMatchObject({ ok: false, reason: "RATE_LIMITED" });
  });

  it("hides and cleans notes exactly at the next Lagos midnight", async () => {
    const lateNow = new Date("2026-12-28T22:59:00.000Z");
    const lateExpiry = nextLagosMidnight(lateNow);
    expect(lateExpiry.toISOString()).toBe("2026-12-28T23:00:00.000Z");
    const result = await sendBirthdayNote(
      actor(expirySender.id, gkCampusId, "GK"),
      { recipientId: expiryCelebrant.id, message: "Last minute note.", privacy: "PUBLIC", idempotencyKey: `expiry-${suffix}-1` },
      lateNow,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    remember(result.noteId);
    const recipientActor = actor(expiryCelebrant.id, gkCampusId, "GK");
    expect(await getReceivedBirthdayNotes(recipientActor, lateNow)).toHaveLength(1);
    expect(await getReceivedBirthdayNote(recipientActor, result.noteId, lateNow)).not.toBeNull();

    const atExpiry = new Date(lateExpiry);
    expect(await getReceivedBirthdayNotes(recipientActor, atExpiry)).toHaveLength(0);
    expect(await getReceivedBirthdayNote(recipientActor, result.noteId, atExpiry)).toBeNull();
    expect(await getTodayBirthdayNotes(actor(expirySender.id, gkCampusId, "GK"), atExpiry)).toHaveLength(0);

    const cleaned = await runBirthdayNoteCleanup(atExpiry);
    expect(cleaned.status).toBe("ok");
    expect(cleaned.notes).toBeGreaterThan(0);
    expect(await prisma.birthdayNote.findUnique({ where: { id: result.noteId } })).toBeNull();
    expect(await prisma.notification.findUnique({ where: { dedupeKey: `birthday-note:${result.noteId}` } })).toBeNull();
  });
});
