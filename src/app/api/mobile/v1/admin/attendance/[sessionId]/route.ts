import { prisma } from "@/lib/db/client";
import { can, programScope, type Actor } from "@/lib/rbac/authorize";
import { listMembers } from "@/modules/members/member.service";
import { checkInUrl, closeSession, markManually, reopenSession } from "@/modules/attendance/attendance.service";
import { isMobileResponse, mobileError, mobileJson, mobilePhotoUrl, requireMobileActor } from "@/lib/api/mobile";
import type { MobileAdminSessionDetail } from "@nifes/contracts";

async function loadSession(sessionId: string) {
  return prisma.attendanceSession.findUnique({
    where: { id: sessionId },
    include: {
      campus: { select: { key: true } },
      qrToken: { select: { token: true } },
      program: { include: { campus: { select: { key: true } }, unit: { include: { campus: { select: { key: true } } } }, family: { include: { campus: { select: { key: true } } } }, dcgGroup: { include: { campus: { select: { key: true } } } } } },
      records: { include: { user: { select: { id: true } } } },
    },
  });
}

function canManage(actor: Actor, session: NonNullable<Awaited<ReturnType<typeof loadSession>>>) {
  const scope = programScope(session.program);
  return can(actor, "attendance:manage", scope) || can(actor, "attendance:mark", scope);
}

async function detail(actor: Actor, sessionId: string): Promise<MobileAdminSessionDetail | null> {
  const session = await loadSession(sessionId);
  if (!session) return null;
  const members = await listMembers(actor, {
    campusId: session.campusId ?? undefined,
    unitId: session.program.unitId ?? undefined,
    familyId: session.program.familyId ?? undefined,
    take: 500,
  });
  const records = new Map(session.records.map((record) => [record.userId, record]));
  return {
    session: {
      id: session.id,
      title: session.title ?? session.program.title,
      status: session.status,
      windowStart: session.windowStart.toISOString(),
      windowEnd: session.windowEnd.toISOString(),
      programId: session.programId,
      programTitle: session.program.title,
      campusKey: session.campus?.key ?? session.program.campus?.key ?? session.program.unit?.campus.key ?? session.program.family?.campus.key ?? null,
      checkIns: session.records.length,
      corrections: 0,
      checkInUrl: session.qrToken ? checkInUrl(session.qrToken.token) : null,
    },
    members: members.map((member) => {
      const record = records.get(member.id);
      return {
        id: member.id,
        name: member.name,
        photoUrl: mobilePhotoUrl(member.id, member.photoFileId),
        level: member.academicLevel,
        department: member.department,
        status: member.status,
        checkedIn: Boolean(record && record.status !== "ABSENT"),
        markedVia: record?.markedVia ?? null,
      };
    }),
  };
}

export async function GET(request: Request, context: { params: Promise<{ sessionId: string }> }) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const { sessionId } = await context.params;
  const loaded = await loadSession(sessionId);
  if (!loaded) return mobileError("NOT_FOUND", 404);
  if (!canManage(session.actor, loaded)) return mobileError("FORBIDDEN", 403);
  const response = await detail(session.actor, sessionId);
  return response ? mobileJson(response) : mobileError("NOT_FOUND", 404);
}

export async function POST(request: Request, context: { params: Promise<{ sessionId: string }> }) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const { sessionId } = await context.params;
  const body = (await request.json().catch(() => null)) as { userId?: string } | null;
  if (!body?.userId) return mobileError("MEMBER_REQUIRED", 400);
  const result = await markManually({ actor: session.actor, sessionId, userId: body.userId });
  if (!result.ok) {
    const status = result.reason === "FORBIDDEN" ? 403 : result.reason === "SESSION_NOT_FOUND" ? 404 : 400;
    return mobileError(result.reason, status);
  }
  const response = await detail(session.actor, sessionId);
  return response ? mobileJson(response) : mobileError("NOT_FOUND", 404);
}

export async function PATCH(request: Request, context: { params: Promise<{ sessionId: string }> }) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const { sessionId } = await context.params;
  const body = (await request.json().catch(() => null)) as { action?: "close" | "reopen" } | null;
  if (body?.action !== "close" && body?.action !== "reopen") return mobileError("INVALID_ACTION", 400);
  const result = body.action === "close"
    ? await closeSession(session.actor, sessionId)
    : await reopenSession(session.actor, sessionId);
  if (!result.ok) {
    const status = result.reason === "FORBIDDEN" ? 403 : result.reason === "NOT_FOUND" ? 404 : 400;
    return mobileError(result.reason, status);
  }
  const response = await detail(session.actor, sessionId);
  return response ? mobileJson(response) : mobileError("NOT_FOUND", 404);
}
