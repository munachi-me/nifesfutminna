import Link from "next/link";
import { notFound } from "next/navigation";
import { FilterBar, FilterResultCount, FilterSearch, FilterSubmit } from "@/components/app/FilterBar";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { BirthdayMemberCard, BirthdayTodayStrip, BirthdayWeekPanel } from "@/components/birthdays/BirthdayMemberCard";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { hasPermissionAssignment } from "@/lib/rbac/authorize";
import { getAdminBirthdayView } from "@/modules/birthdays/birthday.service";
import { formatBirthday } from "@/modules/birthdays/birthday.rules";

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
  const sharing = view.sharing.filter(matches);
  const today = view.today.filter(matches);
  const week = view.week.filter(matches);
  const upcoming = week.filter((member) => member.occurrenceLabel !== "Today");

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
        <FilterResultCount count={sharing.length} noun="matches" />
      </FilterBar>

      {!view.ownBirthday ? (
        <Notice tone="info">
          {actor.isSuperAdmin
            ? "The Super Administrator account is not a member profile, so it has no birthday to match. Birthday lists below still follow the selected campus context."
            : <>Your own birthday is not set. Add it in <Link href="/settings" className="font-semibold underline">Settings</Link> to use “Who shares my birthday?”.</>}
        </Notice>
      ) : null}

      <section className="grid gap-2.5 sm:grid-cols-3" aria-label="Birthday summary">
        <div className="app-panel p-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Today</p>
          <p className="mt-1 text-xl font-bold text-[var(--app-text)]">{view.today.length}</p>
        </div>
        <div className="app-panel p-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">This week</p>
          <p className="mt-1 text-xl font-bold text-[var(--app-text)]">{view.week.length}</p>
        </div>
        <div className="app-panel p-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Share your birthday</p>
          <p className="mt-1 text-xl font-bold text-[var(--app-text)]">{view.sharing.length}</p>
        </div>
      </section>

      <BirthdayTodayStrip members={today} hrefFor={hrefFor} showCampus={view.campusKeys.length > 1} />
      <BirthdayWeekPanel members={upcoming} hrefFor={hrefFor} viewAllHref={`${base}/birthdays`} showCampus={view.campusKeys.length > 1} />

      <section className="app-panel overflow-hidden" aria-labelledby="admin-sharing-birthday-heading">
        <div className="app-panel-header">
          <div>
            <h2 id="admin-sharing-birthday-heading" className="app-panel-title">Who shares my birthday?</h2>
            <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
              {view.ownBirthday ? `Members born on ${formatBirthday(view.ownBirthday)} within your scope.` : "Set your birthday to use this section."}
            </p>
          </div>
          {view.sharing.length > 0 ? <FilterResultCount count={sharing.length} noun="members" /> : null}
        </div>
        <FilterBar action={`${base}/birthdays`}>
        <FilterSearch defaultValue={q ?? ""} placeholder="Search members by name" label="Search birthday list" />
        <FilterSubmit />
        <FilterResultCount count={sharing.length} noun="matches" />
      </FilterBar>

      {!view.ownBirthday ? (
          <p className="px-4 py-4 text-xs text-[var(--app-text-muted)]">No birthday is set for your member profile.</p>
        ) : sharing.length === 0 ? (
          <EmptyState message={query ? "No member in your scope matches that name." : "No other visible member shares your birthday in your scope yet."} />
        ) : (
          <div className="grid grid-cols-2 gap-2.5 p-3 min-[480px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6">
            {sharing.map((member) => (
              <BirthdayMemberCard key={`${member.campusKey}:${member.id}`} member={member} href={hrefFor(member)} label="Same day" showCampus={view.campusKeys.length > 1} />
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
