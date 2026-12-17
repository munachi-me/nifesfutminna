"use client";

import { useEffect, useMemo, useState } from "react";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Icon } from "@/components/dashboard/Icon";
import { ProgramImage } from "@/components/media/ProgramImage";
import { AttachmentInput } from "./AttachmentInput";
import { RichTextEditor, sanitizePreviewHtml } from "./RichTextEditor";
import type { ScopeOption } from "./AnnouncementComposer";

type ProgramScope = "BOTH_CAMPUSES" | "CAMPUS" | "UNIT" | "FAMILY" | "DCG";

const SCOPES: { value: ProgramScope; label: string }[] = [
  { value: "BOTH_CAMPUSES", label: "Both campuses" },
  { value: "CAMPUS", label: "Campus" },
  { value: "UNIT", label: "Unit" },
  { value: "FAMILY", label: "Family" },
  { value: "DCG", label: "DCG" },
];

interface SessionDraft {
  campusKey: "GK" | "BOSSO" | "BOTH";
  title: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  instructions: string;
  attendanceEnabled: boolean;
}

function newSession(campusKey: SessionDraft["campusKey"]): SessionDraft {
  return { campusKey, title: "", startsAt: "", endsAt: "", venue: "", instructions: "", attendanceEnabled: true };
}

function campusSuffix(name: string | undefined): string | null {
  return name?.match(/\(([^)]+)\)\s*$/)?.[1] ?? null;
}

function formatPreviewDate(value: string): string {
  if (!value) return "Date to be announced";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date to be announced";
  return date.toLocaleString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });
}

function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function ProgramPreview({
  title,
  description,
  scope,
  campusLabel,
  audienceLabel,
  startsAt,
  endsAt,
  venue,
  capacity,
  requiresRegistration,
  visibility,
  files,
  linked,
  publishLinked,
  imageUrl,
}: {
  title: string;
  description: string;
  scope: ProgramScope;
  campusLabel: string;
  audienceLabel: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  capacity: string;
  requiresRegistration: boolean;
  visibility: string;
  files: File[];
  linked: boolean;
  publishLinked: boolean;
  imageUrl: string | null;
}) {
  const body = sanitizePreviewHtml(description);
  return (
    <article className="overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-[0_1px_2px_rgba(17,16,22,0.05)]">
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[var(--app-surface-muted)]">
        <ProgramImage title={title || "Program preview"} src={imageUrl} sizes="(min-width: 1024px) 380px, 100vw" />
        <span className="absolute left-3 top-3 rounded-full bg-[var(--app-surface)] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-secondary)] shadow-sm">
          Preview
        </span>
      </div>
      <div className="p-4">
        <div className="flex flex-wrap items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-brand-text)]">
          <span>{audienceLabel}</span>
          <span aria-hidden>·</span>
          <span className="text-[var(--app-text-subtle)]">{scope.toLowerCase()}</span>
          <span aria-hidden>·</span>
          <span className="text-[var(--app-text-subtle)]">{visibility === "PUBLIC" ? "public" : "members"}</span>
        </div>
        <h3 className="mt-2 text-xl font-semibold tracking-tight text-[var(--app-text)]">{title || "Untitled program"}</h3>
        <dl className="mt-3 grid gap-2 text-[11px] text-[var(--app-text-secondary)] sm:grid-cols-2">
          <div>
            <dt className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Starts</dt>
            <dd className="mt-0.5">{formatPreviewDate(startsAt)} WAT</dd>
          </div>
          <div>
            <dt className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Ends</dt>
            <dd className="mt-0.5">{endsAt ? `${formatPreviewDate(endsAt)} WAT` : "Not set"}</dd>
          </div>
          <div>
            <dt className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Venue</dt>
            <dd className="mt-0.5">{venue || "To be announced"}</dd>
          </div>
          <div>
            <dt className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Campus</dt>
            <dd className="mt-0.5">{campusLabel}</dd>
          </div>
        </dl>
        <div className="mt-4 border-t border-[var(--app-border)] pt-3">
          {body ? (
            <div className="rich-text text-xs leading-6 text-[var(--app-text-secondary)]" dangerouslySetInnerHTML={{ __html: body }} />
          ) : (
            <p className="text-xs text-[var(--app-text-muted)]">Program details will appear here.</p>
          )}
        </div>
        <p className="mt-3 text-[10px] text-[var(--app-text-subtle)]">
          {requiresRegistration ? "Registration required" : "No registration required"}
          {capacity ? ` · Capacity ${capacity}` : ""}
        </p>
        {files.length > 0 ? (
          <ul className="mt-3 space-y-1.5 border-t border-[var(--app-border)] pt-3">
            {files.map((file) => (
              <li key={`${file.name}:${file.size}:${file.lastModified}`} className="flex items-center gap-2 text-[11px] text-[var(--app-text-secondary)]">
                <Icon name="files" className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-subtle)]" />
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <span className="shrink-0 text-[10px] text-[var(--app-text-subtle)]">{fileSize(file.size)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {linked ? (
          <div className="mt-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)]/50 p-3">
            <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-brand-text)]">Linked announcement</p>
            <p className="mt-1 text-xs font-semibold text-[var(--app-text)]">{title || "Untitled program"}</p>
            <p className="mt-0.5 text-[10px] text-[var(--app-text-muted)]">
              {publishLinked ? "Publishes with the program" : "Saved as a draft announcement"}
            </p>
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function ProgramComposer({
  action,
  campuses,
  units,
  families,
  dcgGroups,
  defaultCampusId,
  embedded = false,
  onCancel,
}: {
  action: (formData: FormData) => void | Promise<void>;
  campuses: Array<ScopeOption & { key: string }>;
  units: ScopeOption[];
  families: ScopeOption[];
  dcgGroups: ScopeOption[];
  defaultCampusId?: string;
  embedded?: boolean;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState("MEMBERS");
  const [scope, setScope] = useState<ProgramScope>("CAMPUS");
  const [audience, setAudience] = useState("CAMPUS");
  const [sessions, setSessions] = useState<SessionDraft[]>([]);
  const [campusId, setCampusId] = useState(defaultCampusId ?? "");
  const [unitId, setUnitId] = useState("");
  const [familyId, setFamilyId] = useState("");
  const [dcgGroupId, setDcgGroupId] = useState("");
  const [venue, setVenue] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [capacity, setCapacity] = useState("");
  const [requiresRegistration, setRequiresRegistration] = useState(false);
  const [linked, setLinked] = useState(true);
  const [publishLinked, setPublishLinked] = useState(true);
  const [files, setFiles] = useState<File[]>([]);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [dirty, setDirty] = useState(false);

  const imageFile = useMemo(() => files.find((file) => file.type.startsWith("image/")) ?? null, [files]);

  useEffect(() => {
    if (!imageFile) {
      setImageUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function changeScope(next: ProgramScope) {
    setScope(next);
    setAudience(next === "BOTH_CAMPUSES" ? "BOTH_CAMPUSES" : next);
    if (next === "BOTH_CAMPUSES" && sessions.length === 0) {
      setSessions([newSession("GK"), newSession("BOSSO")]);
    }
  }

  function updateSession(index: number, patch: Partial<SessionDraft>) {
    setSessions((current) => current.map((session, itemIndex) => (itemIndex === index ? { ...session, ...patch } : session)));
  }

  const previewStart = scope === "BOTH_CAMPUSES" ? sessions[0]?.startsAt ?? "" : startsAt;
  const previewEnd = scope === "BOTH_CAMPUSES" ? sessions[0]?.endsAt ?? "" : endsAt;
  const previewVenue = scope === "BOTH_CAMPUSES" ? sessions[0]?.venue ?? "" : venue;

  const campusLabel =
    scope === "BOTH_CAMPUSES"
      ? "Both campuses"
      : scope === "CAMPUS"
      ? campuses.find((campus) => campus.id === campusId)?.name ?? "Campus not selected"
      : scope === "UNIT"
        ? campusSuffix(units.find((unit) => unit.id === unitId)?.name) ?? "Campus not selected"
        : scope === "FAMILY"
          ? campusSuffix(families.find((family) => family.id === familyId)?.name) ?? "Campus not selected"
          : dcgGroupId
            ? "GK"
            : "Campus not selected";

  const audienceLabel =
    scope === "BOTH_CAMPUSES"
      ? "Both campuses"
      : scope === "CAMPUS"
      ? "Campus-wide"
      : scope === "UNIT"
        ? units.find((unit) => unit.id === unitId)?.name.replace(/\s*\([^)]+\)\s*$/, "") ?? "Select a unit"
        : scope === "FAMILY"
          ? families.find((family) => family.id === familyId)?.name.replace(/\s*\([^)]+\)\s*$/, "") ?? "Select a family"
          : dcgGroups.find((group) => group.id === dcgGroupId)?.name ?? "Select a DCG cell";

  return (
    <div id="create-program" className={embedded ? "overflow-hidden" : "surface-card overflow-hidden rounded-2xl"}>
      <div className="border-b border-[var(--app-border)] bg-[var(--app-surface-muted)]/55 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--app-text)]">{embedded ? "Program details" : "Create a program"}</h2>
            <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">The preview uses the fields you enter. Nothing is published until you confirm.</p>
          </div>
          <button
            type="button"
            onClick={() => setPreviewOpen((value) => !value)}
            aria-expanded={previewOpen}
            aria-controls="program-preview"
            className="btn-secondary text-xs lg:hidden"
          >
            <Icon name="eye" className="h-3.5 w-3.5" /> {previewOpen ? "Back to editor" : "Preview"}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_390px]">
        <form
          action={action}
          onChange={() => setDirty(true)}
          className={`space-y-4 p-4 sm:p-6 ${previewOpen ? "hidden lg:block" : "block"}`}
        >
          {scope !== "CAMPUS" && scope !== "BOTH_CAMPUSES" ? <input type="hidden" name="audience" value={audience} /> : null}
          {scope === "BOTH_CAMPUSES" ? <input type="hidden" name="sessions" value={JSON.stringify(sessions)} /> : null}
          <section className="space-y-3 rounded-xl border border-[var(--app-border)] p-3 sm:p-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Program details</h3>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
              <label className="field-label">
                Program title
                <input
                  name="title"
                  required
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Sunday Celebration Service"
                  className="field text-base font-semibold"
                />
              </label>
              <label className="field-label">
                Visibility
                <select name="visibility" value={visibility} onChange={(event) => setVisibility(event.target.value)} className="field">
                  <option value="MEMBERS">Members</option>
                  <option value="PUBLIC">Public</option>
                </select>
              </label>
            </div>
            <RichTextEditor name="description" label="Program details" required={false} onChange={setDescription} />
          </section>

          {scope !== "BOTH_CAMPUSES" ? <section className="grid gap-3 rounded-xl border border-[var(--app-border)] p-3 sm:grid-cols-2 sm:p-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)] sm:col-span-2">Schedule and venue</h3>
            <label className="field-label">
              Starts at
              <input name="startsAt" type="datetime-local" required value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="field" />
            </label>
            <label className="field-label">
              Ends at (optional)
              <input name="endsAt" type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className="field" />
            </label>
            <label className="field-label">
              Venue
              <input name="venue" value={venue} onChange={(event) => setVenue(event.target.value)} placeholder="Main Auditorium" className="field" />
            </label>
            <label className="field-label">
              Capacity (optional)
              <input name="capacity" type="number" min={1} value={capacity} onChange={(event) => setCapacity(event.target.value)} className="field" />
            </label>
            <label className="flex items-center gap-2 text-sm text-[var(--app-text-secondary)] sm:col-span-2">
              <input
                name="requiresRegistration"
                type="checkbox"
                checked={requiresRegistration}
                onChange={(event) => setRequiresRegistration(event.target.checked)}
              />
              Requires registration
            </label>
          </section> : null}

          <section className="grid gap-3 rounded-xl border border-[var(--app-border)] p-3 sm:grid-cols-2 sm:p-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)] sm:col-span-2">Audience</h3>
            <label className="field-label">
              Scope
              <select name="scope" required value={scope} onChange={(event) => changeScope(event.target.value as ProgramScope)} className="field">
                {SCOPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            {scope === "CAMPUS" || scope === "BOTH_CAMPUSES" ? (
              <label className="field-label">
                Audience
                <select name="audience" value={audience} onChange={(event) => setAudience(event.target.value)} className="field">
                  <option value="CAMPUS">Campus members</option>
                  <option value="ALL_MEMBERS">All NIFES members</option>
                  <option value="BOTH_CAMPUSES">Both campuses</option>
                  <option value="PUBLIC">Public visitors</option>
                </select>
              </label>
            ) : null}
            {scope === "CAMPUS" ? (
              <label className="field-label">
                Campus
                <select name="campusId" required value={campusId} onChange={(event) => setCampusId(event.target.value)} className="field">
                  <option value="">Select campus</option>
                  {campuses.map((campus) => <option key={campus.id} value={campus.id}>{campus.name}</option>)}
                </select>
              </label>
            ) : null}
            {scope === "UNIT" ? (
              <label className="field-label">
                Unit
                <select name="unitId" required value={unitId} onChange={(event) => setUnitId(event.target.value)} className="field">
                  <option value="">Select unit</option>
                  {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
                </select>
              </label>
            ) : null}
            {scope === "FAMILY" ? (
              <label className="field-label">
                Family
                <select name="familyId" required value={familyId} onChange={(event) => setFamilyId(event.target.value)} className="field">
                  <option value="">Select family</option>
                  {families.map((family) => <option key={family.id} value={family.id}>{family.name}</option>)}
                </select>
              </label>
            ) : null}
            {scope === "DCG" ? (
              <label className="field-label">
                DCG group (GK only)
                <select name="dcgGroupId" required value={dcgGroupId} onChange={(event) => setDcgGroupId(event.target.value)} className="field">
                  <option value="">Select DCG cell</option>
                  {dcgGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
                </select>
              </label>
            ) : null}
          </section>

          {scope === "BOTH_CAMPUSES" ? (
            <section className="space-y-3 rounded-xl border border-[var(--app-border)] p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Campus sessions</h3>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className="btn-secondary px-2.5 py-1 text-[11px]" onClick={() => setSessions((current) => [...current, newSession("GK")])}>Add GK session</button>
                  <button type="button" className="btn-secondary px-2.5 py-1 text-[11px]" onClick={() => setSessions((current) => [...current, newSession("BOSSO")])}>Add Bosso session</button>
                  <button type="button" className="btn-secondary px-2.5 py-1 text-[11px]" onClick={() => setSessions((current) => [...current, newSession("BOTH")])}>Add joint session</button>
                </div>
              </div>
              {sessions.length === 0 ? <p className="text-xs text-[var(--app-text-muted)]">Add at least one session. A joint session uses one shared venue.</p> : null}
              {sessions.map((session, index) => (
                <div key={`${session.campusKey}-${index}`} className="grid gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-muted)]/40 p-3 sm:grid-cols-2">
                  <label className="field-label">
                    Session campus
                    <select value={session.campusKey} onChange={(event) => updateSession(index, { campusKey: event.target.value as SessionDraft["campusKey"] })} className="field">
                      <option value="GK">GK</option>
                      <option value="BOSSO">Bosso</option>
                      <option value="BOTH">Joint / one venue</option>
                    </select>
                  </label>
                  <label className="field-label">
                    Session title
                    <input value={session.title} onChange={(event) => updateSession(index, { title: event.target.value })} placeholder="GK session" className="field" />
                  </label>
                  <label className="field-label">
                    Starts at
                    <input type="datetime-local" required value={session.startsAt} onChange={(event) => updateSession(index, { startsAt: event.target.value })} className="field" />
                  </label>
                  <label className="field-label">
                    Ends at
                    <input type="datetime-local" value={session.endsAt} onChange={(event) => updateSession(index, { endsAt: event.target.value })} className="field" />
                  </label>
                  <label className="field-label">
                    Venue
                    <input value={session.venue} onChange={(event) => updateSession(index, { venue: event.target.value })} className="field" />
                  </label>
                  <label className="field-label">
                    Instructions
                    <input value={session.instructions} onChange={(event) => updateSession(index, { instructions: event.target.value })} className="field" />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[var(--app-text-secondary)] sm:col-span-2">
                    <input type="checkbox" checked={session.attendanceEnabled} onChange={(event) => updateSession(index, { attendanceEnabled: event.target.checked })} /> Attendance enabled for this session
                  </label>
                  <button type="button" className="btn-ghost justify-self-start px-2 py-1 text-[11px] sm:col-span-2" onClick={() => setSessions((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove session</button>
                </div>
              ))}
            </section>
          ) : null}

          <section className="rounded-xl border border-[var(--app-border)] p-3 sm:p-4">
            <AttachmentInput onChange={setFiles} />
          </section>

          <section className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)]/40 p-3 sm:p-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-[var(--app-text-secondary)]">
              <input name="createLinkedAnnouncement" type="checkbox" checked={linked} onChange={(event) => setLinked(event.target.checked)} /> Create a linked announcement
            </label>
            {linked ? (
              <div className="mt-3 space-y-2">
                <label className="flex items-center gap-2 text-sm text-[var(--app-text-secondary)]">
                  <input name="publishLinkedAnnouncement" type="checkbox" checked={publishLinked} onChange={(event) => setPublishLinked(event.target.checked)} /> Publish the linked announcement immediately
                </label>
                <p className="text-xs leading-5 text-[var(--app-text-muted)]">
                  The announcement uses the program title and details. Its audience follows the program scope: campus, forum, unit or DCG.
                </p>
              </div>
            ) : null}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--app-border)] pt-4">
            <p className="text-xs text-[var(--app-text-muted)]" aria-live="polite">
              {dirty ? "Unsaved changes" : "Ready to publish"}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {onCancel ? <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button> : null}
              <ConfirmSubmit
                label="Publish program"
                pendingLabel="Creating…"
                confirmLabel="Publish program"
                title="Publish this program?"
                description={`“${title || "Untitled program"}” will be created${linked ? " with a linked announcement" : ""}. You can still edit it after publishing.`}
                className="btn-primary"
                icon="check"
              />
            </div>
          </div>
        </form>

        <aside
          id="program-preview"
          className={`border-t border-[var(--app-border)] bg-[var(--app-surface-muted)]/35 p-4 lg:border-l lg:border-t-0 lg:p-5 ${previewOpen ? "block" : "hidden lg:block"}`}
        >
          <div className="lg:sticky lg:top-4">
            <p className="mb-3 text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--app-text-subtle)]">Member-facing preview</p>
            <ProgramPreview
              title={title}
              description={description}
              scope={scope}
              campusLabel={campusLabel}
              audienceLabel={audienceLabel}
              startsAt={previewStart}
              endsAt={previewEnd}
              venue={previewVenue}
              capacity={capacity}
              requiresRegistration={requiresRegistration}
              visibility={visibility}
              files={files}
              linked={linked}
              publishLinked={publishLinked}
              imageUrl={imageUrl}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
