import { getDirectoryMember, listDirectoryMembers, type DirectoryClassification } from "@/modules/members/member-directory.service";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import {
  isMobileResponse,
  mapDirectoryMember,
  mobileError,
  mobileJson,
  requireMobileActor,
} from "@/lib/api/mobile";
import type { MobileDirectoryResponse } from "@nifes/contracts";

const CLASSIFICATIONS = new Set<DirectoryClassification>(["MAIN_HOUSE", "UNIT_HEAD", "UNIT_EXCO", "FAMILY_LC", "FAMILY_EXCO"]);

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;

  const url = new URL(request.url);
  const classification = url.searchParams.get("classification");
  const page = Number(url.searchParams.get("page") ?? "1");
  const result = await listDirectoryMembers({
    q: url.searchParams.get("q")?.trim() || undefined,
    campusKey: normalizeCampusKey(url.searchParams.get("campus")) ?? undefined,
    academicLevel: url.searchParams.get("level") || undefined,
    unitId: url.searchParams.get("unit") || undefined,
    familyId: url.searchParams.get("family") || undefined,
    classification: classification && CLASSIFICATIONS.has(classification as DirectoryClassification)
      ? (classification as DirectoryClassification)
      : undefined,
    page: Number.isFinite(page) ? page : 1,
  });

  const response: MobileDirectoryResponse = {
    members: result.members.map(mapDirectoryMember),
    total: result.total,
    page: result.page,
    pageCount: result.pageCount,
  };
  return mobileJson(response);
}

export async function POST(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const body = (await request.json().catch(() => null)) as { memberId?: string } | null;
  const memberId = body?.memberId?.trim();
  if (!memberId) return mobileError("MEMBER_REQUIRED", 400);
  const member = await getDirectoryMember(memberId);
  if (!member) return mobileError("MEMBER_NOT_FOUND", 404);
  return mobileJson({ member: mapDirectoryMember(member) });
}
