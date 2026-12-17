import { MemberProfileCard } from "@/components/profiles/MemberProfileCard";

export interface DirectoryMemberCardData {
  id: string;
  name: string;
  photoUrl: string | null;
  forum: string | null;
  unit: string | null;
  campus?: string | null;
  excoTag?: string | null;
  birthdayToday?: boolean;
}

export function DirectoryMemberCard({ member, href }: { member: DirectoryMemberCardData; href: string }) {
  return (
    <MemberProfileCard
      href={href}
      member={{
        id: member.id,
        name: member.name,
        photoUrl: member.photoUrl,
        family: member.forum,
        unit: member.unit,
        campus: member.campus ? `${member.campus} Campus` : null,
        badge: member.excoTag?.replace(/\s+(GK|BOSSO)$/i, "") ?? (member.birthdayToday ? "Birthday" : null),
        birthdayLabel: member.birthdayToday ? "Today" : null,
      }}
      personRowVariant="directory"
    />
  );
}
