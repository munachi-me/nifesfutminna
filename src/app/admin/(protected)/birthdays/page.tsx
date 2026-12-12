import { notFound } from "next/navigation";
import { FilterBar, FilterResultCount, FilterSearch, FilterSubmit } from "@/components/app/FilterBar";
import { EmptyState, PageHeader } from "@/components/ui";
import { BirthdayMemberCard, BirthdayTodayStrip, BirthdayWeekPanel } from "@/components/birthdays/BirthdayMemberCard";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { hasPermissionAssignment } from "@/lib/rbac/authorize";
import { getAdminBirthdayView } from "@/modules/birthdays/birthday.service";

export default async function AdminBirthdaysPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) notFound();
  if (!actor.isSuperAdmin && !hasPermissionAssignment(actor, ["members:read", "members:read.brothers", "members:read.sisters"])) {
    notFound();
  }

  const { q } = await searchParams;
  const view = await getAdminBirthdayView(actor);
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const hrefFor = (member: { id: string }) => `${base}/members/${member.id}`;
  const query = q?.trim().toLowerCase() ?? "";
  const matches = (member: { name: string }) => !query || member.name.toLowerCase().includes(query);
  const today = view.today.filter(matches);
  const week = view.week.filter(matches);
  const upcoming = week.filter((member) => member.occurrenceLabel !== "Today");
  const weekKeys = new Set(week.map((member) => `${member.campusKey}:${member.id}`));
  const month = view.month.filter(matches);
  const laterThisMonth = month.filter((member) => !weekKeys.has(`${member.campusKey}:${member.id}`));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Community"
        title="Birthdays"
        description={`Birthdays within your administrative scope: ${view.scopeLabel}.`}
        actions={
          <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">
            {view.today.length} today · {view.week.length} this week
          </span>
        }
      />

      <FilterBar action={`${base}/birthdays`}>
        <FilterSearch defaultValue={q ?? ""} placeholder="Search members by name" label="Search birthday list" />
        <FilterSubmit />
        <FilterResultCount count={month.length} noun="matches" />
      </FilterBar>

      <section className="grid gap-2.5 sm:grid-cols-3" aria-label="Birthday summary">
        <div className="app-panel p-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Today</p>
          <p className="mt-1 text-xl font-bold text-[var(--app-text)]">{today.length}</p>
        </div>
        <div className="app-panel p-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">This week</p>
          <p className="mt-1 text-xl font-bold text-[var(--app-text)]">{week.length}</p>
        </div>
        <div className="app-panel p-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">This month</p>
          <p className="mt-1 text-xl font-bold text-[var(--app-text)]">{month.length}</p>
        </div>
      </section>

      <BirthdayTodayStrip members={today} hrefFor={hrefFor} showCampus={view.campusKeys.length > 1} />
      <BirthdayWeekPanel members={upcoming} hrefFor={hrefFor} viewAllHref={`${base}/birthdays`} showCampus={view.campusKeys.length > 1} />

      <section className="app-panel overflow-hidden" aria-labelledby="admin-month-birthday-heading">
        <div className="app-panel-header">
          <div>
            <h2 id="admin-month-birthday-heading" className="app-panel-title">Later this month</h2>
            <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
              Birthdays this month that are not already in today&apos;s or this week&apos;s list.
            </p>
          </div>
          <FilterResultCount count={laterThisMonth.length} noun="members" />
        </div>
        {laterThisMonth.length === 0 ? (
          <EmptyState message={query ? "No member in your scope matches that name." : "No more birthdays later this month."} />
        ) : (
          <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 2xl:grid-cols-3">
            {laterThisMonth.map((member) => (
              <BirthdayMemberCard key={`${member.campusKey}:${member.id}`} member={member} href={hrefFor(member)} label="This month" showCampus={view.campusKeys.length > 1} />
            ))}
          </div>
        )}
      </section>

      <p className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-4 py-3 text-xs leading-5 text-[var(--app-text-muted)]">
        Birthday lists honor each member&apos;s visibility preference and your existing member-read scope, including unit, forum and gender restrictions. No birth year is stored or displayed.
      </p>
    </div>
  );
}
