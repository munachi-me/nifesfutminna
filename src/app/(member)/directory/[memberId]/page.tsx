import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/server";
import { MemberKpiOverview, MemberProfileDetails, MemberProfileHero, type MemberProfileData } from "@/components/members/MemberProfile";
import { isMainHouseExecutive, memberClassifications, memberPositions } from "@/modules/members/member-positions";
import { getDirectoryMember } from "@/modules/members/member-directory.service";
import { displayUserTag } from "@/lib/rbac/tag-display";
import { getAttendanceKpi } from "@/modules/attendance/attendance-kpi.service";
import { birthdayMatchesDate, todayInLagos } from "@/modules/birthdays/birthday.rules";

export default async function DirectoryMemberPage({ params }: { params: Promise<{ memberId: string }> }) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { memberId } = await params;
  const member = await getDirectoryMember(memberId);
  if (!member) notFound();
  const attendance = actor.id === member.id ? await getAttendanceKpi(member.id) : null;
  const executive = isMainHouseExecutive(member);
  const birthdayToday = Boolean(
    member.birthdayDay &&
    member.birthdayMonth &&
    (member.id === actor.id || member.birthdayVisible) &&
    birthdayMatchesDate({ day: member.birthdayDay, month: member.birthdayMonth }, todayInLagos()),
  );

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
    dcgGroups: member.dcgMemberships.map((membership) => [membership.dcgGroup.name, membership.dcgGroup.locationName].filter(Boolean).join(" · ")),
    phone: executive ? member.phone : null,
    tags: member.tags.map((tag) => displayUserTag(tag)),
    birthdayToday,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/directory" className="text-xs font-semibold text-[var(--app-link)] hover:underline">← Back to member directory</Link>
        {actor.id === member.id ? <Link href="/settings" className="btn-secondary px-3 py-1.5 text-xs">Edit profile</Link> : null}
      </div>
      <MemberProfileHero member={profile} showPublicPhone={executive} />
      <MemberKpiOverview member={profile} attendance={attendance} />
      <MemberProfileDetails member={profile} showPublicPhone={executive} />
      <p className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-4 py-3 text-xs leading-5 text-[var(--app-text-muted)]">
        {executive
          ? "Main House executive phone numbers are public. Other contact details, attendance records and administrative information remain private."
          : "Contact details, attendance records and administrative information are private. Only public member information is shown here."}
      </p>
    </div>
  );
}
