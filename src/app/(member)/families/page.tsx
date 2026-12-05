import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { applyToFamilyAction } from "../actions";

export default async function FamiliesPage({
  searchParams,
}: {
  searchParams: Promise<{ applied?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { applied, error } = await searchParams;

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      familyMemberships: { include: { family: { include: { identity: true } } } },
      familyApplications: { where: { status: "PENDING" }, include: { family: { include: { identity: true } } } },
    },
  });
  const families = await prisma.campusFamily.findMany({
    where: { campusId: user?.campusId ?? "none", isActive: true },
    include: {
      identity: true,
      _count: { select: { memberships: true } },
      headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
    },
    orderBy: { identity: { level: "asc" } },
  });
  const activeFamilyIds = new Set(user?.familyMemberships.filter((m) => m.status === "ACTIVE").map((m) => m.familyId) ?? []);
  const pendingFamilyIds = new Set(user?.familyApplications.map((a) => a.familyId) ?? []);
  const cohortFamily = families.find((family) => family.identity.level === user?.academicLevel);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Community"
        title="Families"
        description="Each campus has its own family groups. You belong to the family of your cohort; Family Head approval is required. Family reassignment is handled by authorized leadership."
      />
      {applied ? <Notice tone="success">Family application submitted.</Notice> : null}
      {error ? <Notice tone="error">Could not complete the action ({error}).</Notice> : null}
      {!cohortFamily ? <Notice tone="info">Your cohort family is not configured for this campus yet.</Notice> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {families.length === 0 ? <EmptyState message="No families configured for your campus yet." /> : families.map((family) => {
          const active = activeFamilyIds.has(family.id);
          const pending = pendingFamilyIds.has(family.id);
          const isCohort = family.identity.level === user?.academicLevel;
          return (
            <Card key={family.id} title={family.identity.name}>
              <p className="text-sm text-slate-600">
                {family.identity.level}L cohort · {family._count.memberships} members
                {family.identity.isPlaceholder ? " · name pending" : ""}
              </p>
              <p className="text-xs text-slate-500">Family Head: {family.headTerms[0]?.user.name ?? "Not yet appointed"}</p>
              <div className="mt-3 text-sm">
                {active ? <span className="text-green-700">Your family</span> : pending ? (
                  <span className="text-amber-700">Application pending</span>
                ) : isCohort ? (
                  <form action={applyToFamilyAction}>
                    <input type="hidden" name="familyId" value={family.id} />
                    <button className="btn-primary px-3 py-2 text-xs">Apply to cohort family</button>
                  </form>
                ) : (
                  <span className="text-xs text-slate-400">Not your cohort</span>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
