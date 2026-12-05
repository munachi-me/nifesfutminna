import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { applyToUnitAction, leaveUnitAction, withdrawUnitApplicationAction } from "../actions";

export default async function UnitsPage({
  searchParams,
}: {
  searchParams: Promise<{ applied?: string; left?: string; withdrawn?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { applied, left, withdrawn, error } = await searchParams;

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      unitMemberships: { include: { unit: true } },
      unitApplications: { where: { status: "PENDING" }, include: { unit: true } },
    },
  });
  const units = await prisma.unit.findMany({
    where: { campusId: user?.campusId ?? "none", isActive: true },
    include: { _count: { select: { memberships: true } } },
    orderBy: { name: "asc" },
  });
  const membershipByUnit = new Map(user?.unitMemberships.map((m) => [m.unitId, m]) ?? []);
  const pendingByUnit = new Map(user?.unitApplications.map((a) => [a.unitId, a]) ?? []);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Community"
        title="Units"
        description="You may belong to multiple units. Unit membership requires Unit Head approval; a pending or rejected application never affects your general membership."
      />
      {applied ? <Notice tone="success">Application submitted.</Notice> : null}
      {left ? <Notice tone="info">You have left the unit. Your record is preserved.</Notice> : null}
      {withdrawn ? <Notice tone="info">Application withdrawn.</Notice> : null}
      {error ? <Notice tone="error">Could not complete the action ({error}).</Notice> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {units.length === 0 ? <EmptyState message="No units configured for your campus yet." /> : units.map((unit) => {
          const membership = membershipByUnit.get(unit.id);
          const pending = pendingByUnit.get(unit.id);
          return (
            <Card key={unit.id} title={unit.name}>
              <p className="text-sm text-slate-600">{unit.alias ? `${unit.alias} · ` : ""}{unit.headDesignation} · {unit._count.memberships} members</p>
              <div className="mt-3 text-sm">
                {membership?.status === "ACTIVE" ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-green-700">Member ({membership.role.toLowerCase()})</span>
                    {membership.role !== "HEAD" ? (
                      <form action={leaveUnitAction}>
                        <input type="hidden" name="unitId" value={unit.id} />
                        <button className="text-xs text-red-600 hover:underline">Leave unit</button>
                      </form>
                    ) : null}
                  </div>
                ) : pending ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-amber-700">Application pending</span>
                    <form action={withdrawUnitApplicationAction}>
                      <input type="hidden" name="applicationId" value={pending.id} />
                      <button className="text-xs text-slate-600 hover:underline">Withdraw</button>
                    </form>
                  </div>
                ) : (
                  <form action={applyToUnitAction} className="flex items-end gap-2">
                    <input type="hidden" name="unitId" value={unit.id} />
                    <input name="note" placeholder="Optional note" className="field mt-0 min-w-0 flex-1 text-xs" />
                    <button className="btn-primary px-3 py-2 text-xs">Apply</button>
                  </form>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
