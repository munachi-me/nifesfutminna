import Link from "next/link";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { MemberAvatar } from "@/components/MemberAvatar";
import { applyToUnitAction, leaveUnitAction, withdrawUnitApplicationAction } from "../actions";

function roleLabel(role: "MEMBER" | "EXECUTIVE" | "HEAD"): string {
  return role === "HEAD" ? "Unit Head" : role === "EXECUTIVE" ? "Executive" : "Member";
}

export default async function UnitsPage({
  searchParams,
}: {
  searchParams: Promise<{ unit?: string; view?: string; applied?: string; left?: string; withdrawn?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { unit: requestedUnitId, view, applied, left, withdrawn, error } = await searchParams;
  const layout = view === "grid" ? "grid" : "list";

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      unitMemberships: { include: { unit: true }, orderBy: { joinedAt: "asc" } },
      unitApplications: { where: { status: "PENDING" }, include: { unit: true } },
    },
  });
  if (!user) return null;

  const activeMemberships = user.unitMemberships.filter((membership) => membership.status === "ACTIVE");
  const selectedMembership =
    activeMemberships.find((membership) => membership.unitId === requestedUnitId) ?? activeMemberships[0] ?? null;
  const pendingByUnit = new Map(user.unitApplications.map((application) => [application.unitId, application]));
  const activeByUnit = new Set(activeMemberships.map((membership) => membership.unitId));

  const [selectedUnit, campusUnits] = await Promise.all([
    selectedMembership
      ? prisma.unit.findUnique({
          where: { id: selectedMembership.unitId },
          include: {
            memberships: {
              where: { status: "ACTIVE" },
              include: { user: { select: { id: true, name: true, department: true, academicLevel: true, photoFileId: true } } },
            },
          },
        })
      : Promise.resolve(null),
    prisma.unit.findMany({
      where: { campusId: user.campusId ?? "none", isActive: true },
      include: { memberships: { where: { status: "ACTIVE" }, select: { id: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  const selectedMembers = selectedUnit
    ? [...selectedUnit.memberships].sort((a, b) => {
        const order = { HEAD: 0, EXECUTIVE: 1, MEMBER: 2 } as const;
        return order[a.role] - order[b.role] || a.user.name.localeCompare(b.user.name);
      })
    : [];
  const otherUnits = campusUnits.filter((unit) => !activeByUnit.has(unit.id));
  const viewHref = (nextView: "list" | "grid") => {
    const params = new URLSearchParams();
    if (selectedMembership) params.set("unit", selectedMembership.unitId);
    params.set("view", nextView);
    return `/units?${params.toString()}`;
  };
  const memberCard = (membership: (typeof selectedMembers)[number]) => (
    <article key={membership.id} className="rounded-2xl border border-[var(--app-border)] p-4 sm:p-5">
      <div className="flex items-start gap-4">
        <MemberAvatar
          name={membership.user.name}
          src={membership.user.photoFileId ? `/api/members/${membership.user.id}/photo` : null}
          size="lg"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="text-base font-semibold text-[var(--app-text)]">
              {membership.user.name}
              {membership.user.id === user.id ? (
                <span className="ml-2 rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--app-brand-text)]">
                  You
                </span>
              ) : null}
            </p>
            <span className="shrink-0 rounded-full bg-[var(--app-surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--app-text-secondary)]">
              {roleLabel(membership.role)}
            </span>
          </div>
          <p className="mt-2 text-sm leading-6 text-[var(--app-text-muted)]">
            {[membership.user.department, membership.user.academicLevel ? `${membership.user.academicLevel}L` : null]
              .filter(Boolean)
              .join(" · ") || "Profile details not set"}
          </p>
        </div>
      </div>
    </article>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Community"
        title={activeMemberships.length > 1 ? "My units" : "My unit"}
        description="See every member of your unit. If you belong to more than one unit, switch between them below. Unit membership requires Unit Head approval; a pending application never affects your general membership."
        actions={
          selectedUnit ? (
            <div className="flex rounded-lg border border-[var(--app-border)] p-0.5" role="group" aria-label="Member view">
              <Link href={viewHref("list")} aria-pressed={layout === "list"} className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${layout === "list" ? "bg-[var(--app-brand-solid)] text-white" : "text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]"}`}>List</Link>
              <Link href={viewHref("grid")} aria-pressed={layout === "grid"} className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${layout === "grid" ? "bg-[var(--app-brand-solid)] text-white" : "text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]"}`}>Grid</Link>
            </div>
          ) : null
        }
      />
      {applied === "1" ? <Notice tone="success">Your application was sent to the Unit Head for review.</Notice> : null}
      {left === "1" ? <Notice tone="success">You left the unit.</Notice> : null}
      {withdrawn === "1" ? <Notice tone="success">Your pending application was withdrawn.</Notice> : null}
      {error ? <Notice tone="error">Could not complete the action ({error}).</Notice> : null}

      {activeMemberships.length === 0 ? (
        <Card title="You have not joined a unit yet" description="Choose a unit below to apply. The Unit Head reviews each application.">
          <EmptyState message="No active unit membership." />
        </Card>
      ) : (
        <>
          {activeMemberships.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="My units">
              {activeMemberships.map((membership) => {
                const active = membership.unitId === selectedMembership?.unitId;
                return (
                  <Link
                    key={membership.id}
                    href={`/units?unit=${membership.unitId}`}
                    role="tab"
                    aria-selected={active}
                    className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                      active
                        ? "bg-[var(--app-brand-solid)] text-white"
                        : "border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)] hover:bg-[var(--app-brand-soft)]"
                    }`}
                  >
                    {membership.unit.name}
                  </Link>
                );
              })}
            </div>
          ) : null}

          {selectedUnit && selectedMembership ? (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
              <Card
                title={`${selectedUnit.name} members`}
                description={`${selectedMembers.length} active ${selectedMembers.length === 1 ? "member" : "members"} · ${selectedUnit.headDesignation}${selectedUnit.alias ? ` · ${selectedUnit.alias}` : ""}`}
                action={
                  selectedMembership.role !== "HEAD" ? (
                    <form action={leaveUnitAction}>
                      <input type="hidden" name="unitId" value={selectedUnit.id} />
                      <button className="text-xs font-semibold text-red-600 hover:underline">Leave unit</button>
                    </form>
                  ) : null
                }
              >
                {selectedMembers.length === 0 ? (
                  <EmptyState message="No active members yet." />
                ) : layout === "grid" ? (
                  <div className="grid gap-4 sm:grid-cols-2">{selectedMembers.map(memberCard)}</div>
                ) : (
                  <ul className="divide-y divide-[var(--app-border)]">
                    {selectedMembers.map((membership) => (
                      <li key={membership.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--app-text)]">
                            {membership.user.name}
                            {membership.user.id === user.id ? (
                              <span className="ml-2 rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--app-brand-text)]">
                                You
                              </span>
                            ) : null}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                            {[membership.user.department, membership.user.academicLevel ? `${membership.user.academicLevel}L` : null]
                              .filter(Boolean)
                              .join(" · ") || "Profile details not set"}
                          </p>
                        </div>
                        <span className="rounded-full bg-[var(--app-surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--app-text-secondary)]">
                          {roleLabel(membership.role)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card title="Your membership" description="Your role and application status in this unit.">
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Role</dt>
                    <dd className="mt-0.5 font-semibold text-[var(--app-text)]">{roleLabel(selectedMembership.role)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Joined</dt>
                    <dd className="mt-0.5 text-[var(--app-text-secondary)]">{selectedMembership.joinedAt.toLocaleDateString("en-NG")}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Campus</dt>
                    <dd className="mt-0.5 text-[var(--app-text-secondary)]">{selectedUnit.campusId === user.campusId ? "Your campus" : "Other campus"}</dd>
                  </div>
                </dl>
              </Card>
            </div>
          ) : null}
        </>
      )}

      <Card title="Other units at your campus" description="You may belong to multiple units. Applying does not remove your existing memberships.">
        {otherUnits.length === 0 ? (
          <EmptyState message="You already belong to every active unit on your campus." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {otherUnits.map((unit) => {
              const pending = pendingByUnit.get(unit.id);
              return (
                <div key={unit.id} className="rounded-xl border border-[var(--app-border)] p-3">
                  <p className="text-sm font-semibold text-[var(--app-text)]">{unit.name}</p>
                  <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                    {unit.headDesignation} · {unit.memberships.length} {unit.memberships.length === 1 ? "member" : "members"}
                  </p>
                  <div className="mt-3">
                    {pending ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-amber-700">Application pending</span>
                        <form action={withdrawUnitApplicationAction}>
                          <input type="hidden" name="applicationId" value={pending.id} />
                          <button className="text-xs font-semibold text-[var(--app-text-secondary)] hover:underline">Withdraw</button>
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
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
