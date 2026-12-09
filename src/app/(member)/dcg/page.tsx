import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, Notice, PageHeader } from "@/components/ui";

export default async function DcgPage() {
  const actor = await getCurrentActor();
  if (!actor) return null;

  const memberships = await prisma.dcgMembership.findMany({
    where: { userId: actor.id, status: "ACTIVE", dcgGroup: { isActive: true } },
    include: { dcgGroup: true },
    orderBy: { joinedAt: "desc" },
  });

  if (memberships.length === 1) {
    redirect(`/dcg/${memberships[0]!.dcgGroupId}`);
  }

  if (memberships.length > 1) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Community"
          title="My DCG"
          description="Only one active DCG cell is allowed. These legacy memberships need reconciliation by campus DCG leadership."
        />
        <Notice tone="warning">You have more than one active DCG membership. Ask campus DCG leadership to transfer you to one cell.</Notice>
        <Card title="Your active cells">
          <div className="space-y-2">
            {memberships.map((membership) => (
              <Link key={membership.id} href={`/dcg/${membership.dcgGroupId}`} className="block rounded-lg border border-[var(--app-border)] p-3 hover:bg-[var(--app-brand-soft)]">
                <p className="text-sm font-semibold text-[var(--app-text)]">{membership.dcgGroup.name}</p>
                <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">{membership.dcgGroup.locationName ?? membership.dcgGroup.location ?? "Location not set"}</p>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  redirect("/dcg/find");
}
