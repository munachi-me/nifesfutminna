import { prisma } from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { can, campusIdsFor, familyIdsFor, unitIdsFor } from "@/lib/rbac/authorize";
import { listMembers } from "@/modules/members/member.service";
import { isMobileResponse, mobileError, mobileJson, mobilePhotoUrl, requireMobileActor } from "@/lib/api/mobile";
import type { MobileAdminMember } from "@nifes/contracts";

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const allowed = can(session.actor, "members:read", {}) || campusIdsFor(session.actor, ["members:read"]).length > 0 || unitIdsFor(session.actor, ["members:read"]).length > 0 || familyIdsFor(session.actor, ["members:read"]).length > 0;
  if (!allowed) return mobileError("FORBIDDEN", 403);

  const url = new URL(request.url);
  const search = url.searchParams.get("q")?.trim() ?? "";
  const campusKey = url.searchParams.get("campus");
  const level = url.searchParams.get("level");
  const campus = campusKey
    ? await prisma.campus.findUnique({ where: { key: campusKey === "BOSSO" ? "BOSSO" : "GK" }, select: { id: true } })
    : null;
  const members = await listMembers(session.actor, {
    search: search || undefined,
    campusId: campus?.id,
    academicLevel: level || undefined,
    take: 200,
  });

  const response: MobileAdminMember[] = members.map((member) => ({
    id: member.id,
    name: member.name,
    email: member.email,
    phone: member.phone,
    gender: member.gender,
    campusKey: normalizeCampusKey(member.campus?.key),
    campusName: member.campus?.name ?? null,
    academicLevel: member.academicLevel,
    department: member.department,
    status: member.status,
    unitNames: member.unitMemberships.map((membership) => membership.unit.name),
    familyName: member.familyMemberships[0]?.family.identity.name ?? null,
    tags: member.tags.map((tag) => ({ key: tag.tag.key, name: tag.tag.name })),
    photoUrl: mobilePhotoUrl(member.id, member.photoFileId),
  }));
  return mobileJson({ members: response });
}
