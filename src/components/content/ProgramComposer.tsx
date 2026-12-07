"use client";

import { useState } from "react";
import { PendingButton } from "@/components/PendingButton";
import { RichTextEditor } from "./RichTextEditor";
import { AttachmentInput } from "./AttachmentInput";
import type { ScopeOption } from "./AnnouncementComposer";

export function ProgramComposer({
  action,
  campuses,
  units,
  families,
  dcgGroups,
  defaultCampusId,
}: {
  action: (formData: FormData) => void | Promise<void>;
  campuses: ScopeOption[];
  units: ScopeOption[];
  families: ScopeOption[];
  dcgGroups: ScopeOption[];
  defaultCampusId?: string;
}) {
  const [linked, setLinked] = useState(true);

  return (
    <div className="surface-card overflow-hidden rounded-2xl">
      <div className="border-b border-[var(--app-border)] bg-[var(--app-surface-muted)]/55 px-4 py-3">
        <h2 className="text-sm font-bold text-[var(--app-text)]">Create a program</h2>
        <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">A program is the operational event. You can publish its linked announcement at the same time.</p>
      </div>
      <form action={action} className="grid gap-4 p-4 sm:p-6 xl:grid-cols-3">
        <label className="field-label xl:col-span-2">
          Program title
          <input name="title" required placeholder="Sunday Celebration Service" className="field text-base font-semibold" />
        </label>
        <label className="field-label">
          Visibility
          <select name="visibility" className="field">
            <option value="MEMBERS">Members</option>
            <option value="PUBLIC">Public</option>
          </select>
        </label>

        <div className="xl:col-span-3">
          <RichTextEditor name="description" label="Program details" required={false} />
        </div>

        <div className="xl:col-span-3">
          <AttachmentInput />
        </div>

        <label className="field-label">
          Scope
          <select name="scope" required className="field">
            <option value="CAMPUS">Campus</option>
            <option value="UNIT">Unit</option>
            <option value="FAMILY">Family</option>
            <option value="DCG">DCG</option>
          </select>
        </label>
        <label className="field-label">
          Campus
          <select name="campusId" className="field" defaultValue={defaultCampusId ?? ""}>
            <option value="">Not applicable</option>
            {campuses.map((campus) => <option key={campus.id} value={campus.id}>{campus.name}</option>)}
          </select>
        </label>
        <label className="field-label">
          Unit
          <select name="unitId" className="field">
            <option value="">Not applicable</option>
            {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
          </select>
        </label>
        <label className="field-label">
          Family
          <select name="familyId" className="field">
            <option value="">Not applicable</option>
            {families.map((family) => <option key={family.id} value={family.id}>{family.name}</option>)}
          </select>
        </label>
        <label className="field-label">
          DCG group (GK only)
          <select name="dcgGroupId" className="field">
            <option value="">Not applicable</option>
            {dcgGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select>
        </label>
        <label className="field-label">
          Venue
          <input name="venue" className="field" placeholder="Main Auditorium" />
        </label>
        <label className="field-label">
          Starts at
          <input name="startsAt" type="datetime-local" required className="field" />
        </label>
        <label className="field-label">
          Ends at (optional)
          <input name="endsAt" type="datetime-local" className="field" />
        </label>
        <label className="field-label">
          Capacity (optional)
          <input name="capacity" type="number" min={1} className="field" />
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-[var(--app-text-secondary)]">
          <input name="requiresRegistration" type="checkbox" /> Requires registration
        </label>

        <div className="xl:col-span-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)]/40 p-4">
          <label className="flex items-center gap-2 text-sm font-semibold text-[var(--app-text-secondary)]">
            <input name="createLinkedAnnouncement" type="checkbox" checked={linked} onChange={(event) => setLinked(event.target.checked)} /> Create a linked announcement
          </label>
          {linked ? (
            <div className="mt-3 grid gap-3">
              <label className="flex items-center gap-2 text-sm text-[var(--app-text-secondary)]">
                <input name="publishLinkedAnnouncement" type="checkbox" defaultChecked /> Publish the linked announcement immediately
              </label>
              <p className="text-xs leading-5 text-[var(--app-text-muted)]">
                The announcement uses the program title and details. Its audience follows the program scope: campus, unit, family or DCG.
              </p>
            </div>
          ) : null}
        </div>

        <div className="xl:col-span-3 flex justify-end border-t border-[var(--app-border)] pt-4">
          <PendingButton label="Publish program" pendingLabel="Creating…" className="btn-primary" />
        </div>
      </form>
    </div>
  );
}
