"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/dashboard/Icon";

export interface BulkAction {
  label: string;
  value: string;
  tone?: "primary" | "secondary" | "danger";
  icon?: IconName;
  confirmTitle?: string;
  confirmDescription?: string;
}

export function BulkActionBar({
  formId,
  selectedName,
  action,
  actions,
  noun = "records",
  returnTo,
  fields,
}: {
  formId: string;
  selectedName: string;
  action: (formData: FormData) => void | Promise<void>;
  actions: BulkAction[];
  noun?: string;
  returnTo?: string;
  fields?: Record<string, string>;
}) {
  const [count, setCount] = useState(0);
  const [confirm, setConfirm] = useState<BulkAction | null>(null);
  const actionRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const update = () => {
      const next = document.querySelectorAll<HTMLInputElement>(`input[name="${selectedName}"]:checked`).length;
      setCount(next);
      if (next === 0) setConfirm(null);
    };
    update();
    document.addEventListener("change", update);
    return () => document.removeEventListener("change", update);
  }, [selectedName]);

  useEffect(() => {
    if (!confirm) return;
    confirmRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConfirm(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirm]);

  function submit(value: string) {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form || !actionRef.current) return;
    actionRef.current.value = value;
    form.requestSubmit();
  }

  function choose(next: BulkAction) {
    if (next.confirmTitle) {
      setConfirm(next);
      return;
    }
    submit(next.value);
  }

  function clearSelection() {
    document.querySelectorAll<HTMLInputElement>(`input[name="${selectedName}"]`).forEach((input) => {
      input.checked = false;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  const toneClass = (tone: BulkAction["tone"]) =>
    tone === "danger" ? "btn-danger px-2.5 py-1 text-[11px]" : tone === "primary" ? "btn-primary px-2.5 py-1 text-[11px]" : "btn-secondary px-2.5 py-1 text-[11px]";

  return (
    <>
      <form id={formId} action={action} className="hidden">
        <input ref={actionRef} type="hidden" name="bulkAction" />
        {returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}
        {fields ? Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />) : null}
      </form>

      {count > 0 ? (
        <div className="app-bulk-bar" role="region" aria-label="Bulk actions">
          <span className="app-bulk-count">{count} selected</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {actions.map((item) => (
              <button key={item.value} type="button" className={`inline-flex items-center gap-1 ${toneClass(item.tone)}`} onClick={() => choose(item)}>
                {item.icon ? <Icon name={item.icon} className="h-3.5 w-3.5" /> : null}
                {item.label}
              </button>
            ))}
          </div>
          <button type="button" className="ml-auto text-[11px] font-semibold text-[var(--app-link)] hover:underline" onClick={clearSelection}>
            Clear
          </button>
        </div>
      ) : null}

      {confirm ? (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/50 p-4" role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} className="w-full max-w-md rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-2xl">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--app-accent-text)]">Please confirm</p>
            <h2 id={titleId} className="mt-1 text-lg font-bold text-[var(--app-text)]">{confirm.confirmTitle}</h2>
            <p id={descriptionId} className="mt-2 text-sm leading-6 text-[var(--app-text-muted)]">
              {confirm.confirmDescription ?? `This will affect ${count} selected ${noun}.`} {count} {noun} selected.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setConfirm(null)}>Cancel</button>
              <button ref={confirmRef} type="button" className={toneClass(confirm.tone)} onClick={() => submit(confirm.value)}>{confirm.label}</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
