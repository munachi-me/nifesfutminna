import { prisma } from "@/lib/db/client";
import { notify } from "@/modules/notifications/services/notification.service";

export type ProgramReminderKind = "24H" | "2H";

export function reminderKindFor(startsAt: Date, now: Date): ProgramReminderKind | null {
  const remaining = startsAt.getTime() - now.getTime();
  if (remaining <= 0) return null;
  if (remaining <= 2 * 60 * 60 * 1000) return "2H";
  if (remaining <= 24 * 60 * 60 * 1000) return "24H";
  return null;
}

function whenLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(date);
}

async function eligibleUserIds(program: {
  scope: string;
  campusId: string | null;
  unitId: string | null;
  familyId: string | null;
  dcgGroupId: string | null;
}): Promise<string[]> {
  const base = { status: "ACTIVE" as const, emailVerified: true, anonymizedAt: null };
  const users = await prisma.user.findMany({
    where: {
      ...base,
      ...(program.scope === "CAMPUS"
        ? { campusId: program.campusId ?? "none" }
        : program.scope === "UNIT"
          ? { unitMemberships: { some: { unitId: program.unitId ?? "none", status: "ACTIVE" } } }
          : program.scope === "FAMILY"
            ? { familyMemberships: { some: { familyId: program.familyId ?? "none", status: "ACTIVE" } } }
            : program.scope === "DCG"
              ? { dcgMemberships: { some: { dcgGroupId: program.dcgGroupId ?? "none", status: "ACTIVE" } } }
              : { id: "none" }),
    },
    select: { id: true },
  });
  return users.map((user) => user.id);
}

export async function sendProgramReminders(options: { now?: Date; programId?: string } = {}) {
  const now = options.now ?? new Date();
  const programs = await prisma.program.findMany({
    where: {
      status: "SCHEDULED",
      startsAt: { gt: now, lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) },
      ...(options.programId ? { id: options.programId } : {}),
    },
    select: {
      id: true,
      title: true,
      startsAt: true,
      endsAt: true,
      venue: true,
      scope: true,
      campusId: true,
      unitId: true,
      familyId: true,
      dcgGroupId: true,
    },
    orderBy: { startsAt: "asc" },
    take: 50,
  });

  let sent = 0;
  let skipped = 0;
  for (const program of programs) {
    const kind = reminderKindFor(program.startsAt, now);
    if (!kind) continue;
    const userIds = await eligibleUserIds(program);
    for (const userId of userIds) {
      try {
        await prisma.programReminder.create({ data: { programId: program.id, userId, kind } });
      } catch {
        skipped += 1;
        continue;
      }
      await notify({
        userId,
        title: `${kind === "2H" ? "Starting soon" : "Tomorrow"}: ${program.title}`,
        body: `${program.title} starts ${whenLabel(program.startsAt)}${program.venue ? ` at ${program.venue}` : ""}.`,
        category: "PROGRAM",
        link: "/dashboard/programs",
        email: true,
      }).catch(() => undefined);
      sent += 1;
    }
  }

  return { programs: programs.length, sent, skipped };
}
