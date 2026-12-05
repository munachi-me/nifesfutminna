import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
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
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Units</h1>
      <p className="text-sm text-slate-600">
        You may belong to multiple units. Unit membership requires approval from the Unit Head; a pending or rejected
        application never affects your general membership.
      </p>
      {applied ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Application submitted.</p> : null}
      {left ? <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">You have left the unit. Your record is preserved.</p> : null}
      {withdrawn ? <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">Application withdrawn.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Could not complete the action ({error}).</p> : null}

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
                    <input name="note" placeholder="Optional note" className="min-w-0 flex-1 rounded-md border border-slate-300 p-1.5 text-xs" />
                    <button className="rounded-md bg-[var(--nifes-blue)] px-3 py-1.5 text-xs font-medium text-white">Apply</button>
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
