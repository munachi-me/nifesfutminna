import { prisma } from "@/lib/db/client";
import { getMemberDashboardData } from "@/modules/dashboard/member-dashboard.service";
import { getBirthdayNoteSummary } from "@/modules/birthdays/birthday-note.service";
import {
  isMobileResponse,
  mapAnnouncement,
  mapBirthdayMember,
  mapProgram,
  mobileError,
  mobileJson,
  mobileUserForId,
  requireMobileActor,
} from "@/lib/api/mobile";
import type { MobileDashboard } from "@nifes/contracts";

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;

  const [data, notes, user] = await Promise.all([
    getMemberDashboardData(session.actor),
    getBirthdayNoteSummary(session.actor),
    mobileUserForId(session.actor.id, session.actor),
  ]);
  if (!data || !user) return mobileError("ACCOUNT_UNAVAILABLE", 404);

  const programIds = data.programs.map((program) => program.id);
  const registrations = programIds.length
    ? await prisma.programRegistration.findMany({
        where: { userId: session.actor.id, programId: { in: programIds } },
        select: { programId: true },
      })
    : [];
  const registeredIds = new Set(registrations.map((registration) => registration.programId));

  const response: MobileDashboard = {
    user,
    unreadNotifications: data.unreadCount,
    attendance: {
      present: data.attendance.attended,
      absent: Math.max(0, data.attendance.eligible - data.attendance.attended),
      excused: data.attendance.exempted,
      rate: data.attendance.percentage,
    },
    upcomingPrograms: data.programs.map((program) => ({
      ...mapProgram(program, session.actor.id),
      registered: registeredIds.has(program.id),
    })),
    announcements: data.announcements.slice(0, 8).map(mapAnnouncement),
    birthdays: {
      today: data.birthdays.today.map((member) => mapBirthdayMember(member)),
      week: data.birthdays.week.map((member) => mapBirthdayMember(member, member.occurrenceLabel)),
    },
    notes: {
      receivedTotal: notes.receivedTotal,
      receivedUnread: notes.receivedUnread,
      todayTotal: notes.todayTotal,
    },
  };

  return mobileJson(response);
}
