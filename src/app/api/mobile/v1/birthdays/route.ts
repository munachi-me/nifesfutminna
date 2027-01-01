import { getMemberBirthdayView } from "@/modules/birthdays/birthday.service";
import {
  isMobileResponse,
  mapBirthdayMember,
  mobileJson,
  requireMobileActor,
} from "@/lib/api/mobile";

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;

  const view = await getMemberBirthdayView(session.actor);
  return mobileJson({
    ownName: view.ownName,
    ownBirthday: view.ownBirthday,
    ownBirthdayLabel: view.ownBirthdayLabel,
    ownIsToday: view.ownIsToday,
    today: view.today.map((member) => mapBirthdayMember(member)),
    week: view.week.map((member) => mapBirthdayMember(member, member.occurrenceLabel)),
    month: view.month.map((member) => mapBirthdayMember(member)),
    scopeLabel: view.scopeLabel,
  });
}
