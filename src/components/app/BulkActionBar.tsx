"use client";

import { useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/crud/ConfirmDialog";
import { SelectionActionPane, type SelectionAction } from "@/components/crud/SelectionActionPane";
import type { IconName } from "@/components/dashboard/Icon";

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
  const [busy, setBusy] = useState(false);
  const actionRef = useRef<HTMLInputElement>(null);
  const resetTimer = useRef<number | null>(null);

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

  useEffect(() => () => {
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
  }, []);

  function submit(value: string) {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form || !actionRef.current) return;
    actionRef.current.value = value;
    setBusy(true);
    setConfirm(null);
    form.requestSubmit();
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setBusy(false), 12_000);
  }

  function choose(next: BulkAction) {
    if (busy) return;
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
    setBusy(false);
  }

  const paneActions: SelectionAction[] = actions.map((item) => ({
    key: item.value,
    label: item.label,
    icon: item.icon,
    destructive: item.tone === "danger",
    onSelect: () => choose(item),
  }));

  return (
    <>
      <form id={formId} action={action} className="hidden">
        <input ref={actionRef} type="hidden" name="bulkAction" />
        {returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}
        {fields ? Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />) : null}
      </form>

      <SelectionActionPane
        count={count}
        label={`${noun} selected`}
        actions={paneActions}
        onClear={clearSelection}
        busy={busy}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => {
          if (!busy) setConfirm(null);
        }}
        onConfirm={() => {
          if (confirm) submit(confirm.value);
        }}
        title={confirm?.confirmTitle ?? `Confirm bulk action`}
        description={confirm?.confirmDescription ?? `This will affect ${count} selected ${noun}.`}
        confirmLabel={confirm?.label ?? "Confirm"}
        tone={confirm?.tone === "danger" ? "danger" : "primary"}
        loading={busy}
      />
    </>
  );
}
