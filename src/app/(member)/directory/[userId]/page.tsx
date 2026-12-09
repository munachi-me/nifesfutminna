import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/server";
import { MemberProfileDetails, MemberProfileHero, type MemberProfileData } from "@/components/members/MemberProfile";
import { isMainHouseExecutive, memberClassifications, memberPositions } from "@/modules/members/member-positions";
import { getDirectoryMember } from "@/modules/members/member-directory.service";
import { getAttendanceKpi } from "@/modules/attendance/attendance-kpi.service";
import { AttendanceKpi } from "@/components/members/AttendanceKpi";

export default async function DirectoryMemberPage({ params }: { params: Promise<{ userId: string }> }) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { userId } = await params;
  const member = await getDirectoryMember(userId);
  if (!member) notFound();
  const attendance = actor.id === member.id ? await getAttendanceKpi(member.id) : null;
  const executive = isMainHouseExecutive(member);

  const profile: MemberProfileData = {
    id: member.id,
    name: member.name,
    photoFileId: member.photoFileId,
    campusName: member.campus?.name ?? null,
    department: member.department,
    academicLevel: member.academicLevel,
    families: member.familyMemberships.map((membership) => ({
      name: membership.family.identity.name,
      level: membership.family.academicLevel,
    })),
    units: member.unitMemberships.map((membership) => membership.unit.name),
    positions: memberPositions(member),
    classifications: memberClassifications(member),
    phone: executive ? member.phone : null,
    tags: [],
  };

  return (
    <div className="space-y-4">
      <Link href="/directory" className="text-xs font-semibold text-[var(--app-link)] hover:underline">← Back to member directory</Link>
      <MemberProfileHero member={profile} showPublicPhone={executive} />
      {attendance ? <AttendanceKpi kpi={attendance} label="Your attendance rate" /> : null}
      <MemberProfileDetails member={profile} showPublicPhone={executive} />
      <p className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-4 py-3 text-xs leading-5 text-[var(--app-text-muted)]">
        {executive
          ? "Main House executive phone numbers are public. Other contact details, attendance records and administrative information remain private."
          : "Contact details, attendance records and administrative information are private. Only public member information is shown here."}
      </p>
    </div>
  );
}
