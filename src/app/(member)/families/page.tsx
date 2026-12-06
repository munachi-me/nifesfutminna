import Link from "next/link";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { MemberAvatar } from "@/components/MemberAvatar";
import { applyToFamilyAction } from "../actions";

function roleLabel(role: "MEMBER" | "EXECUTIVE" | "HEAD"): string {
  return role === "HEAD" ? "Family Head" : role === "EXECUTIVE" ? "Executive" : "Member";
}

export default async function FamiliesPage({
  searchParams,
}: {
  searchParams: Promise<{ family?: string; view?: string; applied?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { family: requestedFamilyId, view, applied, error } = await searchParams;
  const layout = view === "grid" ? "grid" : "list";

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      familyMemberships: { include: { family: { include: { identity: true, campus: true } } } },
      familyApplications: { where: { status: "PENDING" }, include: { family: { include: { identity: true } } } },
    },
  });
  if (!user) return null;

  const activeMemberships = user.familyMemberships.filter((membership) => membership.status === "ACTIVE");
  const selectedMembership =
    activeMemberships.find((membership) => membership.familyId === requestedFamilyId) ?? activeMemberships[0] ?? null;
  const pendingApplication = user.familyApplications[0] ?? null;

  const [selectedFamily, cohortFamily] = await Promise.all([
    selectedMembership
      ? prisma.campusFamily.findUnique({
          where: { id: selectedMembership.familyId },
          include: {
            identity: true,
            campus: true,
            headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
            memberships: {
              where: { status: "ACTIVE" },
              include: { user: { select: { id: true, name: true, department: true, academicLevel: true, photoFileId: true } } },
            },
          },
        })
      : Promise.resolve(null),
    prisma.campusFamily.findFirst({
      where: { campusId: user.campusId ?? "none", identity: { level: user.academicLevel ?? "none" }, isActive: true },
      include: { identity: true },
    }),
  ]);

  const selectedMembers = selectedFamily
    ? [...selectedFamily.memberships].sort((a, b) => {
        const order = { HEAD: 0, EXECUTIVE: 1, MEMBER: 2 } as const;
        return order[a.role] - order[b.role] || a.user.name.localeCompare(b.user.name);
      })
    : [];
  const viewHref = (nextView: "list" | "grid") => {
    const params = new URLSearchParams();
    if (selectedMembership) params.set("family", selectedMembership.familyId);
    params.set("view", nextView);
    return `/families?${params.toString()}`;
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
        title="My family"
        description="See every member of your family. Family membership follows your cohort and requires Family Head approval. Family reassignment is handled by authorized leadership."
        actions={
          selectedFamily ? (
            <div className="flex rounded-lg border border-[var(--app-border)] p-0.5" role="group" aria-label="Member view">
              <Link href={viewHref("list")} aria-pressed={layout === "list"} className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${layout === "list" ? "bg-[var(--app-brand-solid)] text-white" : "text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]"}`}>List</Link>
              <Link href={viewHref("grid")} aria-pressed={layout === "grid"} className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${layout === "grid" ? "bg-[var(--app-brand-solid)] text-white" : "text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]"}`}>Grid</Link>
            </div>
          ) : null
        }
      />
      {applied === "1" ? <Notice tone="success">Your family application was sent to the Family Head for review.</Notice> : null}
      {error ? <Notice tone="error">Could not complete the action ({error}).</Notice> : null}

      {activeMemberships.length > 1 ? (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="My families">
          {activeMemberships.map((membership) => {
            const active = membership.familyId === selectedMembership?.familyId;
            return (
              <Link
                key={membership.id}
                href={`/families?family=${membership.familyId}`}
                role="tab"
                aria-selected={active}
                className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-[var(--app-brand-solid)] text-white"
                    : "border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)] hover:bg-[var(--app-brand-soft)]"
                }`}
              >
                {membership.family.identity.name}
              </Link>
            );
          })}
        </div>
      ) : null}

      {selectedFamily && selectedMembership ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Card
            title={`${selectedFamily.identity.name} family members`}
            description={`${selectedMembers.length} active ${selectedMembers.length === 1 ? "member" : "members"} · ${selectedFamily.identity.level}L cohort`}
          >
            {selectedMembers.length === 0 ? (
              <EmptyState message="No active family members yet." />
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

          <Card title="Your family" description="Your cohort identity and current Family Head.">
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Family</dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text)]">
                  {selectedFamily.identity.name}
                  {selectedFamily.identity.isPlaceholder ? " (name pending)" : ""}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Cohort</dt>
                <dd className="mt-0.5 text-[var(--app-text-secondary)]">{selectedFamily.identity.level}L · {selectedFamily.campus.name} campus</dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Family Head</dt>
                <dd className="mt-0.5 text-[var(--app-text-secondary)]">{selectedFamily.headTerms[0]?.user.name ?? "Not yet appointed"}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Your role</dt>
                <dd className="mt-0.5 text-[var(--app-text-secondary)]">{roleLabel(selectedMembership.role)}</dd>
              </div>
              {selectedFamily.identity.level === "500" && selectedFamily.headTerms[0] ? (
                <p className="rounded-lg bg-[var(--app-brand-soft)] p-2 text-xs leading-5 text-[var(--app-brand-text)]">
                  The Family Head also holds the FYB Cord designation. It is the same appointment.
                </p>
              ) : null}
            </dl>
          </Card>
        </div>
      ) : (
        <Card title="You have not joined your family yet" description="Family membership is tied to your academic cohort.">
          {pendingApplication ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Your application to <strong>{pendingApplication.family.identity.name}</strong> is awaiting Family Head approval.
            </div>
          ) : cohortFamily ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--app-border)] p-3">
              <div>
                <p className="text-sm font-semibold text-[var(--app-text)]">{cohortFamily.identity.name}</p>
                <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">{cohortFamily.identity.level}L cohort family</p>
              </div>
              <form action={applyToFamilyAction}>
                <input type="hidden" name="familyId" value={cohortFamily.id} />
                <button className="btn-primary px-3 py-2 text-xs">Apply to my cohort family</button>
              </form>
            </div>
          ) : (
            <EmptyState message="Your cohort family is not configured for this campus yet." />
          )}
        </Card>
      )}
    </div>
  );
}
