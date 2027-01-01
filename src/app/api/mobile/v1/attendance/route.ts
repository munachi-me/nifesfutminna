import { checkInByToken } from "@/modules/attendance/attendance.service";
import { getMemberAttendanceHistory } from "@/modules/attendance/attendance-history.service";
import { getAttendanceKpi } from "@/modules/attendance/attendance-kpi.service";
import {
  isMobileResponse,
  mobileError,
  mobileJson,
  requireMobileActor,
} from "@/lib/api/mobile";

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const [kpi, history] = await Promise.all([
    getAttendanceKpi(session.actor.id),
    getMemberAttendanceHistory(session.actor.id, 20),
  ]);
  return mobileJson({
    kpi: {
      present: kpi.attended,
      absent: Math.max(0, kpi.eligible - kpi.attended),
      excused: kpi.exempted,
      rate: kpi.percentage,
    },
    history: history.map((item) => ({ ...item, date: item.date.toISOString() })),
  });
}

export async function POST(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  const token = body?.token?.trim();
  if (!token) return mobileError("TOKEN_REQUIRED", 400);
  const result = await checkInByToken({
    actor: session.actor,
    token,
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip"),
    userAgent: request.headers.get("user-agent"),
  });
  if (!result.ok) {
    const status = result.reason === "DUPLICATE_CHECK_IN" ? 409 : result.reason === "NOT_ELIGIBLE" ? 403 : 400;
    return mobileError(result.reason, status);
  }
  return mobileJson({ ok: true, recordId: result.recordId });
}
