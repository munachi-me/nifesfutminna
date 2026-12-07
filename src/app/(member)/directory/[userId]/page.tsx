import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/server";
import { Card, PageHeader } from "@/components/ui";
import { MemberAvatar } from "@/components/MemberAvatar";
import { PositionBadges } from "@/components/app/PositionBadges";
import { memberPositions } from "@/modules/members/member-positions";
import { getDirectoryMember } from "@/modules/members/member-directory.service";

export default async function DirectoryMemberPage({ params }: { params: Promise<{ userId: string }> }) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { userId } = await params;
  const member = await getDirectoryMember(userId);
  if (!member) notFound();
  const positions = memberPositions(member);

  return (
    <div className="space-y-4">
      <Link href="/directory" className="text-xs font-semibold text-[var(--app-link)] hover:underline">← Back to member directory</Link>
      <PageHeader eyebrow="Member profile" title={member.name} description="Public member information only. Contact details and private records are not shown in the directory." />
      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Card title="Identity">
          <div className="flex items-center gap-3">
            <MemberAvatar name={member.name} src={member.photoFileId ? `/api/members/${member.id}/photo` : null} size="md" />
            <div>
              <p className="font-semibold text-[var(--app-text)]">{member.name}</p>
              <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">{member.campus?.name ?? "Campus not set"}</p>
              <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">{member.academicLevel ? `${member.academicLevel}L` : "Level not set"}{member.department ? ` · ${member.department}` : ""}</p>
            </div>
          </div>
        </Card>
        <Card title="Organization">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">Family</dt>
              <dd className="mt-1 text-[var(--app-text-secondary)]">
                {member.familyMemberships.map((membership) => `${membership.family.identity.name} (${membership.family.academicLevel}L)`).join(", ") || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">Units</dt>
              <dd className="mt-1 text-[var(--app-text-secondary)]">{member.unitMemberships.map((membership) => membership.unit.name).join(", ") || "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">Position</dt>
              <dd className="mt-1"><PositionBadges positions={positions} max={8} /></dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
