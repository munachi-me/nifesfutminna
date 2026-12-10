import Link from "next/link";
import { EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PRAYER_CATEGORIES, PRAYER_STATUSES } from "@/content/prayer";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { formatDateTimeWAT } from "@/lib/datetime";
import { listPrayerRequests } from "@/modules/prayer/prayer.service";

export async function PrayerRequestsList({
  searchParams,
}: {
  searchParams: { q?: string; status?: string; category?: string; campus?: string; updated?: string; error?: string };
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const result = await listPrayerRequests(actor, {
    q: searchParams.q,
    status: searchParams.status,
    category: searchParams.category,
  });
  if (!result.ok) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have prayer request access.</p>;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operations"
        title="Prayer requests"
        description="Private requests submitted by the public. Both campus prayer teams share this list; only authorised administrators can read it."
      />
      {searchParams.updated === "deleted" ? <Notice tone="success">Prayer request deleted.</Notice> : null}
      {searchParams.error ? <Notice tone="error">That action could not be completed ({searchParams.error}).</Notice> : null}

      <form method="get" className="app-panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,0.7fr))_auto] lg:items-end">
        <label className="field-label text-xs">
          Search
          <input name="q" defaultValue={searchParams.q ?? ""} placeholder="Name, email or request text" className="field mt-1 text-xs" />
        </label>
        <label className="field-label text-xs">
          Status
          <select name="status" defaultValue={searchParams.status ?? ""} className="field mt-1 text-xs">
            <option value="">All statuses</option>
            {PRAYER_STATUSES.map((item) => <option key={item} value={item}>{item.toLowerCase().replaceAll("_", " ")}</option>)}
          </select>
        </label>
        <label className="field-label text-xs">
          Category
          <select name="category" defaultValue={searchParams.category ?? ""} className="field mt-1 text-xs">
            <option value="">All categories</option>
            {PRAYER_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <button type="submit" className="btn-secondary text-xs">Filter</button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState message="No prayer requests match this view." />
      ) : (
        <div className="app-panel overflow-hidden">
          <div className="app-table-wrap">
            <table className="app-table min-w-[900px]">
              <thead>
                <tr><th>Received</th><th>Category</th><th>Campus</th><th>Contact</th><th>Status</th><th>Assigned</th><th>Notes</th><th><span className="sr-only">Open</span></th></tr>
              </thead>
              <tbody>
                {result.items.map(({ campusKey, request }) => (
                  <tr key={request.id}>
                    <td className="whitespace-nowrap text-[var(--app-text-muted)]">{formatDateTimeWAT(request.createdAt)}</td>
                    <td className="whitespace-nowrap">{PRAYER_CATEGORIES.find((item) => item.value === request.category)?.label ?? "Other"}</td>
                    <td className="whitespace-nowrap">{request.campus?.name ?? "Shared"}</td>
                    <td className="max-w-[16rem]">
                      <span className="block truncate font-medium text-[var(--app-text)]">{request.name ?? "Anonymous"}</span>
                      <span className="block truncate text-[var(--app-text-muted)]">{request.phone ?? "No phone"}</span>
                      <span className="block truncate text-[var(--app-text-muted)]">{request.email ?? "No email"}</span>
                    </td>
                    <td><StatusBadge status={request.status} /></td>
                    <td className="max-w-[12rem] truncate">{request.assignedTo?.name ?? "Unassigned"}</td>
                    <td>{request._count.notes}</td>
                    <td><Link href={`${base}/prayer-requests/${request.id}?campus=${campusKey}`} className="font-semibold text-[var(--app-link)] hover:underline">Open</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
