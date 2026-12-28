import Link from "next/link";
import { notFound } from "next/navigation";
import { FilterBar, FilterResultCount, FilterSearch, FilterSelect } from "@/components/app/FilterBar";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { SelectAllCheckbox } from "@/components/SelectAllCheckbox";
import { BulkActionBar } from "@/components/app/BulkActionBar";
import { Icon } from "@/components/dashboard/Icon";
import {
  RowActionExternalLink,
  RowActionGroupLabel,
  RowActionMenu,
  RowActionSeparator,
} from "@/components/RowActionMenu";
import { BirthdayMemberCard, BirthdayTodayStrip, BirthdayWeekPanel } from "@/components/birthdays/BirthdayMemberCard";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { campusShortName } from "@/lib/campus-label";
import { hasPermissionAssignment } from "@/lib/rbac/authorize";
import { getAdminBirthdayView } from "@/modules/birthdays/birthday.service";
import { getAdminBirthdayManagementView, type AdminBirthdayRecord } from "@/modules/birthdays/birthday-celebration.service";
import { hasUsableFlyerTemplate } from "@/modules/birthdays/flyer/template-registry";
import {
  bulkBirthdayAction,
  excludeBirthdayOccurrenceAction,
  generateBirthdayFlyerForMemberAction,
  regenerateBirthdayFlyerAction,
  setBirthdayPublicationAction,
} from "@/app/admin/actions";

const statusLabel: Record<string, string> = {
  READY: "Ready",
  PENDING: "Pending",
  GENERATING: "Generating",
  FAILED: "Failed",
  SKIPPED: "Skipped",
};

function statusTone(status: string): string {
  if (status === "READY") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (status === "FAILED") return "bg-rose-50 text-rose-700 ring-rose-200";
  if (status === "SKIPPED") return "bg-slate-100 text-slate-600 ring-slate-200";
  return "bg-amber-50 text-amber-700 ring-amber-200";
}

function FlyerStatus({ record }: { record: AdminBirthdayRecord }) {
  if (!record.occurrence) return <span className="whitespace-nowrap text-[11px] text-[var(--app-text-subtle)]">Not generated</span>;
  if (record.occurrence.excludedAt) {
    return <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${statusTone("SKIPPED")}`}>Excluded</span>;
  }
  if (record.occurrence.flyerError === "TEMPLATE_UNAVAILABLE") {
    const label = hasUsableFlyerTemplate() ? "Needs regeneration" : "Template unavailable";
    return <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${statusTone("SKIPPED")}`}>{label}</span>;
  }
  return (
    <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${statusTone(record.occurrence.flyerStatus)}`}>
      {statusLabel[record.occurrence.flyerStatus] ?? record.occurrence.flyerStatus}
    </span>
  );
}

export default async function AdminBirthdaysPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; flyer?: string; error?: string; bulk?: string; bulkFailed?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) notFound();
  if (!actor.isSuperAdmin && !hasPermissionAssignment(actor, ["members:read", "members:read.brothers", "members:read.sisters"])) {
    notFound();
  }

  const { q, flyer, error, bulk, bulkFailed } = await searchParams;
  const canManage = actor.isSuperAdmin || hasPermissionAssignment(actor, ["birthdays:manage"]);
  const management = canManage ? await getAdminBirthdayManagementView(actor) : null;
  const view = management ?? (await getAdminBirthdayView(actor));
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

  const records = (management?.records ?? []).filter((record) => {
    if (!matches(record.member)) return false;
    if (!flyer || flyer === "all") return true;
    if (flyer === "published") return Boolean(record.occurrence?.publishedAt && !record.occurrence.excludedAt);
    if (flyer === "pending") return record.occurrence?.flyerStatus === "PENDING" || record.occurrence?.flyerStatus === "GENERATING" || !record.occurrence;
    if (flyer === "failed") return record.occurrence?.flyerStatus === "FAILED";
    if (flyer === "excluded") return Boolean(record.occurrence?.excludedAt);
    return true;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Community"
        title="Birthdays"
        description={`Birthdays and public flyers within your administrative scope: ${view.scopeLabel}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">
              {view.today.length} today · {view.week.length} this week
            </span>
            {canManage ? <Link href={`${base}/birthdays/template`} className="btn-secondary px-3 py-1.5 text-xs">Flyer template</Link> : null}
          </div>
        }
      />

      {error ? <Notice tone="error">That birthday action could not be completed ({error}).</Notice> : null}
      {bulk !== undefined ? (
        <Notice tone={Number(bulkFailed) > 0 ? "warning" : "success"}>
          {bulk} birthday record{bulk === "1" ? "" : "s"} updated
          {Number(bulkFailed) > 0 ? `; ${bulkFailed} could not be changed because of permissions or record state.` : "."}
        </Notice>
      ) : null}

      <FilterBar action={`${base}/birthdays`}>
        <FilterSearch defaultValue={q ?? ""} placeholder="Search members by name" label="Search birthday list" />
        {canManage ? (
          <FilterSelect name="flyer" label="Flyer status" defaultValue={flyer ?? "all"}>
            <option value="all">All flyer statuses</option>
            <option value="published">Published</option>
            <option value="pending">Pending / not generated</option>
            <option value="failed">Failed</option>
            <option value="excluded">Excluded</option>
          </FilterSelect>
        ) : null}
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

      {management ? (
        <section className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5" aria-label="Birthday flyer summary">
          {[
            ["Published this month", management.stats.publishedThisMonth],
            ["Ready", management.stats.ready],
            ["Pending", management.stats.pending],
            ["Failed", management.stats.failed],
            ["Excluded", management.stats.excluded],
          ].map(([label, count]) => (
            <div key={String(label)} className="app-panel p-3">
              <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">{label}</p>
              <p className="mt-1 text-xl font-bold text-[var(--app-text)]">{count}</p>
            </div>
          ))}
        </section>
      ) : null}

      <BirthdayTodayStrip members={today} hrefFor={hrefFor} showCampus={view.campusKeys.length > 1} />
      <BirthdayWeekPanel members={upcoming} hrefFor={hrefFor} viewAllHref={`${base}/birthdays`} showCampus={view.campusKeys.length > 1} />

      {management ? (
        <section className="app-panel overflow-hidden" aria-labelledby="admin-birthday-flyers-heading">
          <div className="app-panel-header">
            <div>
              <h2 id="admin-birthday-flyers-heading" className="app-panel-title">Birthday flyers this month</h2>
              <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                Generate, regenerate, publish or hide flyers for members in your scope. Every action is audited.
              </p>
            </div>
            <FilterResultCount count={records.length} noun="members" />
          </div>

          <BulkActionBar
            formId="birthday-bulk-form"
            selectedName="birthdayId"
            action={bulkBirthdayAction}
            noun="birthday records"
            returnTo={`${base}/birthdays`}
            actions={[
              { label: "Generate flyers", value: "generate", icon: "image" },
              { label: "Publish public", value: "publish", icon: "check" },
              { label: "Hide public", value: "unpublish", icon: "eyeOff" },
              {
                label: "Exclude flyers",
                value: "exclude",
                tone: "danger",
                icon: "trash",
                confirmTitle: "Exclude selected flyers?",
                confirmDescription: "Selected flyers will be removed from the public birthday page and their public assets deleted. Member accounts are kept.",
              },
              {
                label: "Restore flyers",
                value: "restore",
                confirmTitle: "Restore selected flyers?",
                confirmDescription: "Selected flyers will become eligible for publication again. Member accounts are unchanged.",
              },
            ]}
          />

          {records.length === 0 ? (
            <EmptyState message={query || flyer ? "No member matches those filters." : "No birthdays this month in your scope."} />
          ) : (
            <div className="app-table-wrap">
              <table className="app-table min-w-[760px]">
                <thead>
                  <tr>
                    <th className="w-8"><SelectAllCheckbox name="birthdayId" label="Select all birthday records on this page" /></th>
                    <th>Member</th>
                    <th>Campus / forum</th>
                    <th>Flyer</th>
                    <th>Published</th>
                    <th className="app-action-col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((record) => {
                    const occurrence = record.occurrence;
                    const returnTo = `${base}/birthdays`;
                    return (
                      <tr key={`${record.member.campusKey}:${record.member.id}`}>
                        <td className="w-8">
                          <input
                            type="checkbox"
                            form="birthday-bulk-form"
                            name="birthdayId"
                            value={`${record.member.campusKey}:${record.member.id}:${occurrence?.id ?? ""}`}
                            aria-label={`Select ${record.member.name}`}
                            className="h-4 w-4"
                          />
                        </td>
                        <td>
                          <Link href={hrefFor(record.member)} className="font-semibold text-[var(--app-link)] hover:underline">
                            {record.member.name}
                          </Link>
                          <p className="mt-0.5 text-[10px] text-[var(--app-text-subtle)]">{record.member.birthdayLabel}</p>
                        </td>
                        <td className="text-[11px] text-[var(--app-text-muted)]">
                          {campusShortName(record.member.campusName) ?? record.member.campusName}
                          {record.member.familyName ? ` · ${record.member.familyName}` : ""}
                        </td>
                        <td>
                          <FlyerStatus record={record} />
                          {occurrence?.flyerError ? (
                            <p className="mt-1 max-w-[18rem] truncate text-[10px] text-rose-600" title={occurrence.flyerError}>{occurrence.flyerError}</p>
                          ) : null}
                        </td>
                        <td className="text-[11px] text-[var(--app-text-muted)]">
                          {occurrence?.publishedAt
                            ? new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }).format(occurrence.publishedAt)
                            : "Not published"}
                        </td>
                        <td className="app-action-cell">
                          <RowActionMenu label={`Actions for ${record.member.name}`}>
                            {occurrence?.flyerFileId ? (
                              <>
                                <RowActionGroupLabel>Flyer</RowActionGroupLabel>
                                <RowActionExternalLink href={`/api/birthdays/${occurrence.id}/flyer`} icon="eye">Preview flyer</RowActionExternalLink>
                                <RowActionExternalLink href={`/api/birthdays/${occurrence.id}/flyer?download=1&format=jpg`} icon="download">Download JPG</RowActionExternalLink>
                                <RowActionExternalLink href={`/api/birthdays/${occurrence.id}/flyer?download=1&format=png`} icon="download">Download PNG</RowActionExternalLink>
                                <RowActionSeparator />
                              </>
                            ) : null}
                            <RowActionGroupLabel>Manage</RowActionGroupLabel>
                            <form action={occurrence ? regenerateBirthdayFlyerAction : generateBirthdayFlyerForMemberAction} data-row-menu-keep-open>
                              <input type="hidden" name="returnTo" value={returnTo} />
                              {occurrence ? <input type="hidden" name="occurrenceId" value={occurrence.id} /> : <input type="hidden" name="userId" value={record.member.id} />}
                              <button type="submit" role="menuitem" className="app-menu-item w-full justify-start">
                                <Icon name="image" className="h-4 w-4 shrink-0" />
                                <span className="min-w-0 truncate">{occurrence?.flyerFileId ? "Regenerate flyer" : "Generate flyer"}</span>
                              </button>
                            </form>
                            <form action={setBirthdayPublicationAction} data-row-menu-keep-open>
                              <input type="hidden" name="returnTo" value={returnTo} />
                              <input type="hidden" name="userId" value={record.member.id} />
                              <input type="hidden" name="publication" value={record.birthdayPublic ? "private" : "public"} />
                              <button type="submit" role="menuitem" className="app-menu-item w-full justify-start">
                                <Icon name={record.birthdayPublic ? "eyeOff" : "eye"} className="h-4 w-4 shrink-0" />
                                <span className="min-w-0 truncate">{record.birthdayPublic ? "Hide from public" : "Publish publicly"}</span>
                              </button>
                            </form>
                            {occurrence ? (
                              <>
                                <RowActionSeparator />
                                <form action={excludeBirthdayOccurrenceAction} data-row-menu-keep-open>
                                  <input type="hidden" name="returnTo" value={returnTo} />
                                  <input type="hidden" name="occurrenceId" value={occurrence.id} />
                                  <input type="hidden" name="excluded" value={occurrence.excludedAt ? "false" : "true"} />
                                  <input type="hidden" name="reason" value={occurrence.excludedAt ? "" : "Administrative visibility control"} />
                                  <ConfirmSubmit
                                    label={occurrence.excludedAt ? "Restore flyer" : "Exclude flyer"}
                                    pendingLabel={occurrence.excludedAt ? "Restoring…" : "Excluding…"}
                                    confirmLabel={occurrence.excludedAt ? "Restore flyer" : "Exclude flyer"}
                                    title={occurrence.excludedAt ? "Restore this birthday flyer?" : "Exclude this birthday flyer?"}
                                    description={occurrence.excludedAt ? "The flyer will become eligible for publication again. The member account is unchanged." : "The flyer will be removed from the public birthday page and its public asset deleted. The member account is unchanged."}
                                    variant={occurrence.excludedAt ? "neutral" : "danger"}
                                    className="app-menu-item app-menu-danger w-full justify-start"
                                    icon="trash"
                                  />
                                </form>
                              </>
                            ) : null}
                          </RowActionMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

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
        Birthday lists honor each member&apos;s visibility preference and your existing member-read scope, including unit, forum and gender restrictions. Public flyers are separate from the member&apos;s &quot;show my birthday&quot; preference and require the public birthday opt-in. No birth year is stored or displayed.
      </p>
    </div>
  );
}
