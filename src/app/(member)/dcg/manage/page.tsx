import Link from "next/link";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { EmptyState, Notice, PageHeader, Stat } from "@/components/ui";
import { Icon } from "@/components/dashboard/Icon";

export default async function DcgManagePage() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const assignments = await prisma.dcgFacilitatorAssignment.findMany({
    where: { userId: actor.id, endedAt: null, dcgGroup: { isActive: true } },
    include: {
      dcgGroup: {
        include: {
          campus: true,
          _count: {
            select: {
              memberships: { where: { status: "ACTIVE" } },
              programs: true,
            },
          },
        },
      },
    },
    orderBy: { startedAt: "desc" },
  });
  const pending = assignments.length > 0
    ? await prisma.dcgMembership.groupBy({
        by: ["dcgGroupId"],
        where: { dcgGroupId: { in: assignments.map((assignment) => assignment.dcgGroupId) }, status: "PENDING" },
        _count: { _all: true },
      })
    : [];
  const pendingByGroup = new Map(pending.map((row) => [row.dcgGroupId, row._count._all]));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Facilitator"
        title="DCG facilitator workspace"
        description="Manage the cells you facilitate: membership decisions, meetings, attendance, announcements and resources."
        actions={<Link href="/dcg" className="btn-secondary text-xs">All DCG cells</Link>}
      />
      {assignments.length === 0 ? (
        <div className="app-panel">
          <EmptyState title="No facilitator assignment" message="You are not currently an active DCG facilitator. Ask a campus administrator to assign you." />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Stat label="Cells" value={assignments.length} hint="Active facilitator roles" />
            <Stat label="Members" value={assignments.reduce((total, assignment) => total + assignment.dcgGroup._count.memberships, 0)} hint="Across your cells" />
            <Stat label="Pending requests" value={[...pendingByGroup.values()].reduce((total, count) => total + count, 0)} hint="Awaiting decisions" />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {assignments.map((assignment) => {
              const group = assignment.dcgGroup;
              return (
                <Link
                  key={assignment.id}
                  href={`/dcg/${group.id}`}
                  className="app-panel block p-4 transition hover:border-[var(--app-brand-solid)]/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[var(--app-text)]">{group.name}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                        {[group.location, group.cellType === "OFF_CAMPUS" ? "Off campus" : "On campus"].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <Icon name="dcg" className="h-5 w-5 text-[var(--app-brand-solid)]" />
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                    <div><dt className="text-[var(--app-text-subtle)]">Members</dt><dd className="font-semibold text-[var(--app-text)]">{group._count.memberships}</dd></div>
                    <div><dt className="text-[var(--app-text-subtle)]">Meetings</dt><dd className="font-semibold text-[var(--app-text)]">{group._count.programs}</dd></div>
                    <div><dt className="text-[var(--app-text-subtle)]">Pending</dt><dd className="font-semibold text-[var(--app-text)]">{pendingByGroup.get(group.id) ?? 0}</dd></div>
                  </dl>
                </Link>
              );
            })}
          </div>
          <Notice tone="info">Attendance and membership changes are audited. Only the cell facilitator and authorized campus administrators can manage a cell.</Notice>
        </>
      )}
    </div>
  );
}
