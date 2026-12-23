import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { DestructiveAction } from "@/components/crud/DestructiveAction";
import { PendingButton } from "@/components/PendingButton";
import { Card, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PRAYER_CATEGORIES, PRAYER_STATUSES } from "@/content/prayer";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { formatDateTimeWAT } from "@/lib/datetime";
import { canPurge } from "@/lib/rbac/authorize";
import { getPrayerRequestForActor, getPrayerTeamMembers } from "@/modules/prayer/prayer.service";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import {
  addPrayerNoteAction,
  assignPrayerAction,
  deletePrayerAction,
  updatePrayerStatusAction,
} from "@/app/admin/prayer-requests/actions";

export async function PrayerRequestDetail({
  requestId,
  searchParams,
}: {
  requestId: string;
  searchParams: { updated?: string; error?: string; campus?: string };
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const campusKey = normalizeCampusKey(searchParams.campus);
  const found = await getPrayerRequestForActor(actor, requestId, campusKey);
  if (!found) notFound();
  const { request } = found;
  const team = await getPrayerTeamMembers(actor, requestId, found.key);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Private prayer"
        title="Prayer request"
        description="Visible only to the authorised prayer team. Do not copy, publish or forward this content."
        actions={<Link href={`${base}/prayer-requests`} className="btn-secondary text-xs">All prayer requests</Link>}
      />
      {searchParams.updated ? <Notice tone="success">Prayer request updated.</Notice> : null}
      {searchParams.error ? <Notice tone="error">That action could not be completed ({searchParams.error}).</Notice> : null}

      <div className="grid gap-3 lg:grid-cols-[1.35fr_0.65fr]">
        <Card title="Request" description="The requester's own words. Handle with care.">
          <p className="whitespace-pre-wrap break-words text-sm leading-7 text-[var(--app-text-secondary)]">{request.body}</p>
        </Card>
        <div className="space-y-3">
          <Card title="Details">
            <dl className="space-y-3 text-sm">
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Status</dt><dd className="mt-1"><StatusBadge status={request.status} /></dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Received</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{formatDateTimeWAT(request.createdAt)}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Campus</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{request.campus?.name ?? "Shared across campuses"}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Category</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{PRAYER_CATEGORIES.find((item) => item.value === request.category)?.label ?? "Other"}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Assigned to</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{request.assignedTo?.name ?? "Unassigned"}</dd></div>
            </dl>
          </Card>
          <Card title="Requester contact">
            <dl className="space-y-3 text-sm">
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Name</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{request.name ?? "Anonymous"}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Email</dt><dd className="mt-1 break-all text-[var(--app-text-secondary)]">{request.email ?? "Not provided"}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Phone</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{request.phone ?? "Not provided"}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Contact consent</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{request.contactConsent ? "Given" : "Not given — do not contact"}</dd></div>
            </dl>
          </Card>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Update status">
          <form action={updatePrayerStatusAction} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <input type="hidden" name="requestId" value={request.id} />
            <input type="hidden" name="campusKey" value={found.key} />
            <label className="field-label min-w-0 flex-1 text-xs">Status
              <select name="status" required defaultValue={request.status} className="field mt-1 text-xs">
                {PRAYER_STATUSES.map((item) => <option key={item} value={item}>{item.toLowerCase().replaceAll("_", " ")}</option>)}
              </select>
            </label>
            <PendingButton label="Save status" pendingLabel="Saving…" className="text-xs" />
          </form>
        </Card>
        <Card title="Assign within the prayer team">
          <form action={assignPrayerAction} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <input type="hidden" name="requestId" value={request.id} />
            <input type="hidden" name="campusKey" value={found.key} />
            <label className="field-label min-w-0 flex-1 text-xs">Prayer team member
              <select name="assignedToId" defaultValue={request.assignedToId ?? ""} className="field mt-1 text-xs">
                <option value="">Unassigned</option>
                {team.map((member) => <option key={member.user.id} value={member.user.id}>{member.user.name}</option>)}
              </select>
            </label>
            <PendingButton label="Save assignment" pendingLabel="Saving…" variant="secondary" className="text-xs" />
          </form>
        </Card>
      </div>

      <Card title="Prayer-team notes" description="Notes are internal and never shown to the requester.">
        {request.notes.length === 0 ? <p className="text-sm text-[var(--app-text-muted)]">No notes yet.</p> : (
          <ul className="divide-y divide-[var(--app-border)] text-sm">
            {request.notes.map((note) => (
              <li key={note.id} className="py-3 first:pt-0 last:pb-0">
                <p className="whitespace-pre-wrap break-words text-[var(--app-text-secondary)]">{note.body}</p>
                <p className="mt-1 text-[10px] text-[var(--app-text-subtle)]">{note.author?.name ?? "Super Administrator"} · {formatDateTimeWAT(note.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
        <form action={addPrayerNoteAction} className="mt-4 border-t border-[var(--app-border)] pt-4">
          <input type="hidden" name="requestId" value={request.id} />
          <label className="field-label text-xs">Add an internal note
            <textarea name="body" required maxLength={2000} rows={3} className="field mt-1 text-xs" placeholder="Record a prayer update or follow-up." />
          </label>
          <PendingButton label="Add note" pendingLabel="Adding…" variant="secondary" className="mt-3 text-xs" />
        </form>
      </Card>

      {canPurge(actor) ? (
        <DestructiveAction
          title="Delete prayer request"
          description="Only the Super Administrator can permanently delete this request."
        >
          <form action={deletePrayerAction}>
            <input type="hidden" name="requestId" value={request.id} />
            <input type="hidden" name="campusKey" value={found.key} />
            <ConfirmSubmit
              label="Delete"
              pendingLabel="Deleting…"
              confirmLabel="Delete"
              title="Delete this prayer request?"
              description="The request and its internal notes will be permanently removed."
              className="btn-danger px-3 py-1.5 text-xs"
            />
          </form>
        </DestructiveAction>
      ) : null}
    </div>
  );
}
