"use client";

import { useState } from "react";
import { sanitizePreviewHtml } from "./RichTextEditor";
import { PendingButton } from "@/components/PendingButton";
import { RichTextEditor } from "./RichTextEditor";
import { AttachmentInput } from "./AttachmentInput";

export interface ScopeOption {
  id: string;
  name: string;
}

export function AnnouncementComposer({
  action,
  campuses,
  units,
  families,
  dcgGroups,
  programs = [],
  programId,
  allowedAudiences = ["CAMPUS", "UNIT", "FAMILY", "DCG", "DCG_ALL", "PUBLIC", "ALL_MEMBERS", "BOTH_CAMPUSES"],
  defaultAudience = "CAMPUS",
  defaultCampusId,
  embedded = false,
  onCancel,
}: {
  action: (formData: FormData) => void | Promise<void>;
  campuses: ScopeOption[];
  units: ScopeOption[];
  families: ScopeOption[];
  dcgGroups: ScopeOption[];
  programs?: ScopeOption[];
  programId?: string;
  allowedAudiences?: string[];
  defaultAudience?: string;
  defaultCampusId?: string;
  embedded?: boolean;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState(defaultAudience);
  const audienceLabels: Record<string, string> = {
    CAMPUS: "Campus",
    UNIT: "Unit",
    FAMILY: "Family",
    DCG: "DCG cell",
    DCG_ALL: "All DCG members (campus)",
    PUBLIC: "Public visitors",
    ALL_MEMBERS: "All NIFES members",
    BOTH_CAMPUSES: "Both campuses",
  };
  const [preview, setPreview] = useState(false);

  return (
    <div className={embedded ? "overflow-hidden" : "surface-card overflow-hidden rounded-2xl"}>
      <div className="border-b border-[var(--app-border)] bg-[var(--app-surface-muted)]/55 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--app-text)]">Create a post</h2>
            <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">Publish an announcement, save a draft, or preview exactly what your audience will see.</p>
          </div>
          <button
            type="button"
            onClick={() => setPreview((value) => !value)}
            className="rounded-lg border border-[var(--app-border)] px-3 py-1.5 text-xs font-semibold text-[var(--app-text-secondary)] transition hover:bg-[var(--app-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)]"
          >
            {preview ? "Back to editor" : "Preview post"}
          </button>
        </div>
      </div>

      {preview ? (
        <div className="p-4 sm:p-6">
          <article className="mx-auto max-w-2xl rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--app-brand-text)]">{audience.replaceAll("_", " ")}</p>
            <h3 className="mt-1 text-xl font-bold text-[var(--app-text)]">{title || "Untitled announcement"}</h3>
            <p className="mt-1 text-xs text-[var(--app-text-muted)]">NIFES FUTMinna · Just now</p>
            <div className="rich-text mt-4 text-sm leading-7 text-[var(--app-text-secondary)]" dangerouslySetInnerHTML={{ __html: sanitizePreviewHtml(body) }} />
            {body ? null : <p className="mt-4 text-sm text-[var(--app-text-muted)]">Nothing in the body yet.</p>}
          </article>
        </div>
      ) : (
        <form action={action} className="grid gap-4 p-4 sm:p-6 xl:grid-cols-2">
          {programId ? <input type="hidden" name="programId" value={programId} /> : null}
          <label className="field-label xl:col-span-2">
            Post title
            <input
              name="title"
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What do you want the fellowship to know?"
              className="field text-base font-semibold"
            />
          </label>

          <div className="xl:col-span-2">
            <RichTextEditor name="body" label="Post content" onChange={setBody} />
          </div>

          <div className="xl:col-span-2">
            <AttachmentInput />
          </div>

          <label className="field-label">
            Audience
            <select name="audience" required value={audience} onChange={(event) => setAudience(event.target.value)} className="field">
              {allowedAudiences.map((value) => (
                <option key={value} value={value}>{audienceLabels[value] ?? value}</option>
              ))}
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
            DCG group
            <select name="dcgGroupId" className="field">
              <option value="">Not applicable</option>
              {dcgGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
            </select>
          </label>
          <label className="field-label">
            Link to program (optional)
            <select name="programId" className="field">
              <option value="">Not linked</option>
              {programs.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}
            </select>
          </label>
          <label className="field-label">
            Expires at (optional)
            <input name="expiresAt" type="datetime-local" className="field" />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-[var(--app-text-secondary)]">
            <input name="isPinned" type="checkbox" /> Pin announcement
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-[var(--app-text-secondary)]">
            <input name="publish" type="checkbox" defaultChecked /> Publish immediately
          </label>
          <div className="xl:col-span-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--app-border)] pt-4">
            <p className="max-w-xl text-xs leading-5 text-[var(--app-text-muted)]">
              Cross-campus audiences require a system administrator. Forum and unit administrators can only publish inside their assigned scope.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {onCancel ? <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button> : null}
              <PendingButton label="Create announcement" pendingLabel="Publishing…" className="btn-primary" />
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
