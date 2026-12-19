import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/server";
import {
  MemberAttendanceHistory,
  MemberKpiOverview,
  MemberProfileDetails,
  MemberProfileHero,
  type MemberProfileData,
} from "@/components/members/MemberProfile";
import { isMainHouseExecutive, memberClassifications, memberPositions } from "@/modules/members/member-positions";
import { getDirectoryMember, getMemberPrivateProfile } from "@/modules/members/member-directory.service";
import { displayUserTag } from "@/lib/rbac/tag-display";
import { getAttendanceKpi } from "@/modules/attendance/attendance-kpi.service";
import { getMemberAttendanceHistory } from "@/modules/attendance/attendance-history.service";
import { birthdayMatchesDate, todayInLagos } from "@/modules/birthdays/birthday.rules";
import { APP_TIME_ZONE } from "@/lib/datetime";

export default async function DirectoryMemberPage({ params }: { params: Promise<{ memberId: string }> }) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { memberId } = await params;
  const member = await getDirectoryMember(memberId);
  if (!member) notFound();

  const isSelf = actor.id === member.id;
  const executive = isMainHouseExecutive(member);
  const [privateProfile, attendance, attendanceHistory] = await Promise.all([
    isSelf ? getMemberPrivateProfile(member.id) : null,
    isSelf ? getAttendanceKpi(member.id) : null,
    isSelf ? getMemberAttendanceHistory(member.id) : null,
  ]);

  const birthdayToday = Boolean(
    member.birthdayDay &&
    member.birthdayMonth &&
    (isSelf || member.birthdayVisible) &&
    birthdayMatchesDate({ day: member.birthdayDay, month: member.birthdayMonth }, todayInLagos()),
  );

  const memberSince = new Intl.DateTimeFormat("en-NG", {
    month: "short",
    year: "numeric",
    timeZone: APP_TIME_ZONE,
  }).format(member.createdAt);

  const profile: MemberProfileData = {
    id: member.id,
    name: member.name,
    photoFileId: member.photoFileId,
    campusName: member.campus?.name ?? null,
    department: member.department,
    academicLevel: member.academicLevel,
    status: member.status,
    memberSince,
    email: privateProfile?.email ?? null,
    phone: executive ? member.phone : privateProfile?.phone ?? null,
    gender: privateProfile?.gender ?? null,
    matricNumber: privateProfile?.matricNumber ?? null,
    location: privateProfile?.location ?? null,
    families: member.familyMemberships.map((membership) => ({
      name: membership.family.identity.name,
      level: membership.family.academicLevel,
    })),
    units: member.unitMemberships.map((membership) => membership.unit.name),
    positions: memberPositions(member),
    classifications: memberClassifications(member),
    dcgGroups: member.dcgMemberships.map((membership) => [membership.dcgGroup.name, membership.dcgGroup.locationName].filter(Boolean).join(" · ")),
    tags: member.tags.map((tag) => displayUserTag(tag)),
    birthdayToday,
  };

  return (
    <div className="space-y-3">
      <Link href="/directory" className="inline-flex text-xs font-semibold text-[var(--app-link)] hover:underline">← Back to member directory</Link>
      <MemberProfileHero
        member={profile}
        showPrivateContact={isSelf}
        showPublicPhone={executive}
        actions={isSelf ? <Link href="/settings" className="btn-secondary px-3 py-2 text-xs">Edit profile</Link> : null}
      />
      <MemberKpiOverview member={profile} attendance={attendance} />
      {attendanceHistory ? <MemberAttendanceHistory items={attendanceHistory} /> : null}
      <MemberProfileDetails member={profile} showPrivate={isSelf} />
      <p className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-4 py-3 text-xs leading-5 text-[var(--app-text-muted)]">
        {executive
          ? "Main House executive phone numbers are public. Other contact details, attendance records and administrative information remain private."
          : "Contact details, attendance records and administrative information are private. Only public member information is shown here."}
      </p>
    </div>
  );
}
