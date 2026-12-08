import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import MembersPage from "@/app/admin/(protected)/members/page";
import MemberAdministrationPage from "@/app/admin/(protected)/members/[userId]/page";
import AdminPrograms from "@/app/admin/(protected)/programs/page";
import ProgramDetailPage from "@/app/admin/(protected)/programs/[programId]/page";
import AdminFamiliesPage from "@/app/admin/(protected)/families/page";
import FamilyAdmin from "@/app/admin/(protected)/families/[familyId]/page";
import AdminUnitsPage from "@/app/admin/(protected)/units/page";
import UnitAdmin from "@/app/admin/(protected)/units/[unitId]/page";
import AdminAttendance from "@/app/admin/(protected)/attendance/page";
import SessionDetail from "@/app/admin/(protected)/attendance/[sessionId]/page";
import AttendanceFollowUp from "@/app/admin/(protected)/attendance/follow-up/page";
import AdminAnnouncements from "@/app/admin/(protected)/announcements/page";
import AdminApplications from "@/app/admin/(protected)/applications/page";
import LeadershipPage from "@/app/admin/(protected)/leadership/page";
import AdminDcg from "@/app/admin/(protected)/dcg/page";

type AdminPageProps = {
  params: Promise<Record<string, string>>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type AdminPageComponent = (props: AdminPageProps) => ReactNode | Promise<ReactNode>;

/**
 * Ordinary administration uses the same section components under a real
 * campus path. This keeps the campus in the URL while preserving the existing
 * page, action and permission implementations.
 */
function resolvePage(rest: string[]): { Component: AdminPageComponent; params: Record<string, string> } | null {
  const [section, id] = rest;
  if (!section) return null;
  const page = (Component: unknown, params: Record<string, string> = {}) => ({
    Component: Component as AdminPageComponent,
    params,
  });

  if (section === "members") return id ? page(MemberAdministrationPage, { userId: id }) : page(MembersPage);
  if (section === "programs") return id ? page(ProgramDetailPage, { programId: id }) : page(AdminPrograms);
  if (section === "families") return id ? page(FamilyAdmin, { familyId: id }) : page(AdminFamiliesPage);
  if (section === "units") return id ? page(UnitAdmin, { unitId: id }) : page(AdminUnitsPage);
  if (section === "attendance") {
    if (id === "follow-up") return page(AttendanceFollowUp);
    return id ? page(SessionDetail, { sessionId: id }) : page(AdminAttendance);
  }
  if (section === "announcements") return page(AdminAnnouncements);
  if (section === "applications") return page(AdminApplications);
  if (section === "leadership") return page(LeadershipPage);
  if (section === "dcg") return page(AdminDcg);
  return null;
}

export default async function CampusAdminSection({
  params,
  searchParams,
}: {
  params: Promise<{ campusKey: string; rest: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { rest } = await params;
  const resolved = resolvePage(rest);
  if (!resolved) notFound();
  const { Component, params: pageParams } = resolved;
  return <Component params={Promise.resolve(pageParams)} searchParams={searchParams} />;
}
