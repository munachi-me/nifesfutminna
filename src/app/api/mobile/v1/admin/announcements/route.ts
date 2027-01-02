import { announcementAudiences, mobileAdminScopeOptions } from "@/lib/api/mobile-admin";
import { createAnnouncement, listAnnouncementsForAdmin } from "@/modules/announcements/announcement.service";
import { isMobileResponse, mobileError, mobileJson, requireMobileActor } from "@/lib/api/mobile";
import type { AnnouncementAudience } from "@/modules/announcements/announcement.rules";
import type { MobileAdminAnnouncementsResponse } from "@nifes/contracts";

function scopeLabel(row: {
  audience: string;
  campus: { name: string } | null;
  unit: { name: string } | null;
  family: { identity: { name: string } } | null;
  dcgGroup: { name: string } | null;
}): string {
  if (row.unit) return row.unit.name;
  if (row.family) return `${row.family.identity.name} forum`;
  if (row.dcgGroup) return row.dcgGroup.name;
  if (row.campus) return `${row.campus.name} campus`;
  if (row.audience === "BOTH_CAMPUSES") return "Both campuses";
  if (row.audience === "ALL_MEMBERS") return "All members";
  if (row.audience === "PUBLIC") return "Public";
  return row.audience.replaceAll("_", " ").toLowerCase();
}

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  if (!announcementAudiences(session.actor).length) return mobileError("FORBIDDEN", 403);

  const [announcements, options] = await Promise.all([
    listAnnouncementsForAdmin(session.actor),
    mobileAdminScopeOptions(session.actor, "announcements:manage"),
  ]);
  const response: MobileAdminAnnouncementsResponse = {
    announcements: announcements.map((announcement) => ({
      id: announcement.id,
      title: announcement.title,
      body: announcement.body,
      audience: announcement.audience,
      status: announcement.status as "DRAFT" | "PUBLISHED" | "ARCHIVED",
      isPinned: announcement.isPinned,
      scopeLabel: scopeLabel(announcement),
      campusName: announcement.campus?.name ?? announcement.unit?.campus.name ?? announcement.family?.campus.name ?? announcement.dcgGroup?.campus.name ?? null,
      createdAt: announcement.createdAt.toISOString(),
      expiresAt: announcement.expiresAt?.toISOString() ?? null,
    })),
    options: {
      audiences: announcementAudiences(session.actor),
      ...options,
    },
  };
  return mobileJson(response);
}

export async function POST(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  if (!announcementAudiences(session.actor).length) return mobileError("FORBIDDEN", 403);

  const body = (await request.json().catch(() => null)) as
    | {
        title?: string;
        body?: string;
        audience?: string;
        campusId?: string | null;
        unitId?: string | null;
        familyId?: string | null;
        dcgGroupId?: string | null;
        isPinned?: boolean;
        expiresAt?: string | null;
        publish?: boolean;
      }
    | null;
  if (!body?.title?.trim()) return mobileError("TITLE_REQUIRED", 400);
  if (!body.body?.trim()) return mobileError("BODY_REQUIRED", 400);
  if (!body.audience || !announcementAudiences(session.actor).includes(body.audience)) {
    return mobileError("AUDIENCE_NOT_ALLOWED", 403);
  }
  const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) return mobileError("INVALID_EXPIRY", 400);

  const result = await createAnnouncement(session.actor, {
    title: body.title,
    body: body.body,
    audience: body.audience as AnnouncementAudience,
    campusId: body.campusId ?? null,
    unitId: body.unitId ?? null,
    familyId: body.familyId ?? null,
    dcgGroupId: body.dcgGroupId ?? null,
    isPinned: body.isPinned === true,
    expiresAt,
    publish: body.publish !== false,
  });
  if (!result.ok) {
    const status = result.reason === "FORBIDDEN" ? 403 : 400;
    return mobileError(result.reason, status);
  }
  return mobileJson({ ok: true, announcementId: result.announcementId }, { status: 201 });
}
