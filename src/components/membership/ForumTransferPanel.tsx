"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AppDialog } from "@/components/crud/AppDialog";
import { Notice } from "@/components/ui";
import { applyForumTransferAction, previewForumTransferAction } from "@/app/admin/actions";
import type { ForumTransferPreview } from "@/modules/membership/forum.service";

const LEVELS = ["100", "200", "300", "400", "500"] as const;
type Direction = "promote" | "demote";
type PreviewSuccess = Extract<ForumTransferPreview, { ok: true }>;

const ERROR_MESSAGES: Record<string, string> = {
  CAMPUS_REQUIRED: "Choose GK or Bosso.",
  INVALID_FROM_LEVEL: "Choose a valid current level.",
  INVALID_TO_LEVEL: "Choose a valid target level.",
  TARGET_MUST_BE_HIGHER: "The target level must be higher than the current level.",
  TARGET_MUST_BE_LOWER: "The target level must be lower than the current level.",
  SOURCE_FORUM_NOT_FOUND: "No active forum is currently at that level on this campus.",
  FORBIDDEN: "You do not have permission to move forums on that campus.",
  REASON_REQUIRED: "Enter a reason for the change.",
  CONFIRMATION_REQUIRED: "Type the confirmation phrase exactly.",
  NO_ELIGIBLE_MEMBERS: "No active members were found in the selected forum.",
  STATE_CHANGED: "The forum level changed while you were reviewing it. Close this preview and try again.",
  TRANSACTION_FAILED: "The forum move could not be completed. Nothing was changed. Try again.",
};

export interface ForumOption {
  id: string;
  name: string;
  level: string;
  memberCount: number;
  headName: string | null;
}

function messageFor(reason: string): string {
  return ERROR_MESSAGES[reason] ?? `The request could not be completed (${reason}).`;
}

function confirmationFor(direction: Direction): string {
  return direction === "promote" ? "PROMOTE FORUM" : "DEMOTE FORUM";
}

export function ForumTransferPanel({
  campusKey,
  campusName,
  forums,
  initialDirection = "promote",
  initialFrom = "100",
  initialTo = "200",
  initialFamilyId = "",
}: {
  campusKey: string;
  campusName: string;
  forums: ForumOption[];
  initialDirection?: Direction;
  initialFrom?: string;
  initialTo?: string;
  initialFamilyId?: string;
}) {
  const router = useRouter();
  const [direction, setDirection] = useState<Direction>(initialDirection);
  const [fromLevel, setFromLevel] = useState(initialFrom);
  const [toLevel, setToLevel] = useState(initialTo);
  const [familyId, setFamilyId] = useState(initialFamilyId);
  const [preview, setPreview] = useState<PreviewSuccess | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [previewPending, startPreview] = useTransition();
  const [applying, startApply] = useTransition();

  const sourceForums = useMemo(
    () => forums.filter((forum) => forum.level === fromLevel),
    [forums, fromLevel],
  );
  const targetLevels = useMemo(
    () => LEVELS.filter((level) =>
      direction === "promote" ? Number(level) > Number(fromLevel) : Number(level) < Number(fromLevel),
    ),
    [direction, fromLevel],
  );
  const modeLabel = direction === "promote" ? "Promote" : "Demote";
  const confirmation = confirmationFor(direction);

  function resetPreview() {
    setPreview(null);
    setOpen(false);
    setApplyError(null);
  }

  function changeDirection(next: Direction) {
    setDirection(next);
    setFromLevel(next === "demote" ? "200" : "100");
    setToLevel(next === "demote" ? "100" : "200");
    setFamilyId("");
    setError(null);
    setSuccess(null);
    resetPreview();
  }

  function changeFromLevel(next: string) {
    setFromLevel(next);
    setFamilyId("");
    const target = direction === "promote"
      ? String(Math.min(Number(next) + 100, 500))
      : String(Math.max(Number(next) - 100, 100));
    setToLevel(target);
    setError(null);
    setSuccess(null);
    resetPreview();
  }

  function previewTransfer() {
    setError(null);
    setSuccess(null);
    setApplyError(null);
    const form = new FormData();
    form.set("direction", direction);
    form.set("campusKey", campusKey);
    form.set("fromLevel", fromLevel);
    form.set("toLevel", toLevel);
    if (familyId) form.set("familyId", familyId);
    startPreview(async () => {
      const result = await previewForumTransferAction(form);
      if (result.ok) {
        setPreview(result);
        setOpen(true);
      } else {
        setPreview(null);
        setError(messageFor(result.reason));
      }
    });
  }

  function applyTransfer(formData: FormData) {
    formData.set("direction", direction);
    formData.set("campusKey", campusKey);
    formData.set("fromLevel", fromLevel);
    formData.set("toLevel", toLevel);
    if (familyId) formData.set("familyId", familyId);
    if (preview?.previewToken) formData.set("previewToken", preview.previewToken);
    setApplyError(null);
    startApply(async () => {
      const result = await applyForumTransferAction(formData);
      if (!result.ok) {
        setApplyError(messageFor(result.reason));
        return;
      }
      const moved = "promoted" in result ? result.promoted : result.demoted;
      const names = result.families.map((forum) => forum.name).join(", ");
      setOpen(false);
      setPreview(null);
      setSuccess(
        `${modeLabel}d ${moved} member(s) in ${names} from ${fromLevel}L to ${toLevel}L.`,
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {success ? <Notice tone="success">{success}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="surface-card rounded-xl p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">Selected campus</p>
            <p className="mt-1 text-lg font-black text-[var(--app-text)]">{campusName}</p>
          </div>
          <div className="inline-flex rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-muted)] p-1" role="group" aria-label="Forum transfer direction">
            {(["promote", "demote"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={direction === value}
                onClick={() => changeDirection(value)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  direction === value
                    ? "bg-[var(--app-surface)] text-[var(--app-text)] shadow-sm"
                    : "text-[var(--app-text-muted)] hover:text-[var(--app-text)]"
                }`}
              >
                {value === "promote" ? "Promote" : "Demote"}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="field-label">
            Current level
            <select value={fromLevel} onChange={(event) => changeFromLevel(event.target.value)} className="field">
              {LEVELS.map((level) => <option key={level} value={level}>{level}L</option>)}
            </select>
          </label>
          <label className="field-label">
            Target level
            <select value={toLevel} onChange={(event) => { setToLevel(event.target.value); resetPreview(); }} className="field" disabled={targetLevels.length === 0}>
              {targetLevels.length === 0 ? <option value={toLevel}>No valid target</option> : null}
              {targetLevels.map((level) => <option key={level} value={level}>{level}L</option>)}
            </select>
          </label>
          <label className="field-label">
            Forum
            <select value={familyId} onChange={(event) => { setFamilyId(event.target.value); resetPreview(); }} className="field">
              <option value="">All forums at this level</option>
              {sourceForums.map((forum) => (
                <option key={forum.id} value={forum.id}>
                  {forum.name} ({forum.level}L · {forum.memberCount} members)
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <button
              type="button"
              className="btn-primary w-full"
              onClick={previewTransfer}
              disabled={previewPending || targetLevels.length === 0}
              aria-busy={previewPending || undefined}
            >
              {previewPending ? (
                <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current/30 border-t-current" aria-hidden />
              ) : null}
              {previewPending ? "Loading preview…" : "Preview change"}
            </button>
          </div>
        </div>

        {sourceForums.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--app-text-muted)]">
            No active forum is currently at {fromLevel}L on this campus.
          </p>
        ) : null}
      </div>

      <AppDialog
        open={open}
        onClose={() => {
          if (!applying) setOpen(false);
        }}
        title={`${modeLabel} ${preview?.families.map((forum) => forum.name).join(", ") ?? "forum"}`}
        description={`Review the exact effect before applying. ${direction === "promote" ? "Members advance" : "Members move back"} from ${fromLevel}L to ${toLevel}L; forum identities do not change.`}
        size="xl"
        busy={applying}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)} disabled={applying}>
              Cancel
            </button>
            <button type="submit" form="forum-transfer-apply" className="btn-primary" disabled={applying}>
              {applying ? (
                <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current/30 border-t-current" aria-hidden />
              ) : null}
              {applying ? "Applying…" : `${modeLabel} ${preview?.memberCount ?? 0} member(s)`}
            </button>
          </>
        }
      >
        {preview ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--app-border)] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">Forums</p>
                <p className="mt-1 text-sm font-semibold text-[var(--app-text)]">{preview.families.map((forum) => forum.name).join(", ")}</p>
              </div>
              <div className="rounded-lg border border-[var(--app-border)] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">Level change</p>
                <p className="mt-1 text-sm font-semibold text-[var(--app-text)]">{preview.fromLevel}L → {preview.toLevel}L</p>
              </div>
              <div className="rounded-lg border border-[var(--app-border)] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">Members</p>
                <p className="mt-1 text-sm font-semibold text-[var(--app-text)]">{preview.memberCount}</p>
              </div>
            </div>

            <div className="app-table-wrap rounded-lg border border-[var(--app-border)]">
              <table className="app-table min-w-[560px]">
                <thead>
                  <tr><th>Forum</th><th>Current</th><th>Result</th><th>Members</th><th>Family LC</th></tr>
                </thead>
                <tbody>
                  {preview.families.map((forum) => (
                    <tr key={forum.id}>
                      <td className="font-semibold text-[var(--app-text)]">{forum.name}</td>
                      <td>{forum.currentLevel}L</td>
                      <td className="font-semibold text-[var(--app-text)]">{forum.currentLevel}L → {forum.nextLevel}L</td>
                      <td>{forum.memberCount}</td>
                      <td className="text-[var(--app-text-muted)]">{forum.headName ?? "Vacant"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">Member preview</p>
              {preview.members.length === 0 ? (
                <p className="rounded-lg border border-[var(--app-border)] p-3 text-sm text-[var(--app-text-muted)]">No active members in the selected forum.</p>
              ) : (
                <div className="app-table-wrap max-h-64 overflow-y-auto rounded-lg border border-[var(--app-border)]">
                  <table className="app-table min-w-[520px]">
                    <thead>
                      <tr><th>Member</th><th>Current forum</th><th>Result</th></tr>
                    </thead>
                    <tbody>
                      {preview.members.map((member) => (
                        <tr key={member.id}>
                          <td className="font-medium text-[var(--app-text)]">{member.name}</td>
                          <td className="text-[var(--app-text-muted)]">{member.currentFamily ?? "No forum"}</td>
                          <td className="text-xs font-semibold text-[var(--app-text)]">{preview.fromLevel}L → {preview.toLevel}L</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <form id="forum-transfer-apply" action={applyTransfer} className="grid gap-3 sm:grid-cols-2">
              <label className="field-label">
                Reason
                <input name="reason" required placeholder="Why is this forum moving?" className="field" />
              </label>
              <label className="field-label">
                Type {confirmation}
                <input name="confirmation" required autoComplete="off" spellCheck={false} placeholder={confirmation} className="field font-mono" />
              </label>
              {applyError ? (
                <p role="alert" className="sm:col-span-2 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-soft)] px-3 py-2 text-xs leading-5 text-[var(--app-danger-text)]">
                  {applyError}
                </p>
              ) : null}
            </form>
          </div>
        ) : null}
      </AppDialog>
    </div>
  );
}
