"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/crud/ConfirmDialog";
import { SelectionActionPane, type SelectionAction } from "@/components/crud/SelectionActionPane";
import { Notice } from "@/components/ui";
import type { BulkAction } from "@/components/app/BulkActionBar";
import type { BulkDecisionResult } from "@/lib/bulk-decision";

const REASON_MESSAGES: Record<string, string> = {
  EMPTY_SELECTION: "Select at least one application.",
  INVALID_ACTION: "Choose Approve or Reject.",
  INVALID_SELECTION: "A selected record was malformed and was not sent to the server.",
  FORBIDDEN: "You do not have permission to decide one or more selected applications.",
  NOT_FOUND: "The application no longer exists.",
  INVALID_TRANSITION: "The application was already decided.",
  ALREADY_DECIDED: "The application was already decided.",
  UNIT_NOT_FOUND: "The unit no longer exists.",
  FAMILY_NOT_FOUND: "The forum no longer exists.",
  ALREADY_IN_FAMILY: "The applicant already belongs to another forum.",
  UNEXPECTED_ERROR: "An unexpected error prevented this decision.",
  DECISION_FAILED: "The decision could not be saved.",
};

function reasonLabel(reason: string): string {
  return REASON_MESSAGES[reason] ?? reason.replaceAll("_", " ").toLowerCase();
}

export function BulkApplicationActionBar({
  formId,
  selectedName,
  action,
  actions,
  noun = "applications",
}: {
  formId: string;
  selectedName: string;
  action: (formData: FormData) => Promise<BulkDecisionResult>;
  actions: BulkAction[];
  noun?: string;
}) {
  const router = useRouter();
  const [count, setCount] = useState(0);
  const [confirm, setConfirm] = useState<BulkAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BulkDecisionResult | null>(null);
  const busyRef = useRef(false);
  const [, startTransition] = useTransition();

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

  function selectedInputs(): HTMLInputElement[] {
    return Array.from(document.querySelectorAll<HTMLInputElement>(`input[name="${selectedName}"]:checked`));
  }

  function clearSelection() {
    document.querySelectorAll<HTMLInputElement>(`input[name="${selectedName}"]`).forEach((input) => {
      input.checked = false;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    setBusy(false);
    busyRef.current = false;
  }

  function submit(value: string) {
    if (busyRef.current) return;
    const inputs = selectedInputs();
    if (inputs.length === 0) return;

    const form = new FormData();
    form.set("bulkAction", value);
    for (const input of inputs) form.append(selectedName, input.value);

    busyRef.current = true;
    setBusy(true);
    setConfirm(null);
    setResult(null);

    startTransition(async () => {
      try {
        const outcome = await action(form);
        setResult(outcome);
        if (!outcome.ok) return;

        const succeeded = new Set(outcome.succeeded);
        for (const input of inputs) {
          if (!succeeded.has(input.value)) continue;
          const row = input.closest<HTMLElement>("[data-bulk-record]");
          row?.remove();
          input.checked = false;
        }
        document.dispatchEvent(new Event("change"));
        // Reconcile section counts and empty states while preserving the URL,
        // filters, pagination and scroll position. Processed rows are already
        // removed above, so the refresh is not the primary UI update.
        router.refresh();
      } catch {
        setResult({ ok: false, reason: "UNEXPECTED_ERROR" });
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    });
  }

  function choose(next: BulkAction) {
    if (busyRef.current) return;
    if (next.confirmTitle) {
      setConfirm(next);
      return;
    }
    submit(next.value);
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
      <form id={formId} className="hidden" />

      {result ? (
        <Notice tone={!result.ok ? "error" : result.failedCount > 0 ? "warning" : "success"}>
          {result.ok ? (
            <>
              {result.succeededCount} {noun} decided.
              {result.failedCount > 0 ? (
                <>
                  {" "}
                  {result.failedCount} could not be changed:{" "}
                  {Array.from(new Set(result.failed.map((failure) => reasonLabel(failure.reason)))).join("; ")}.
                  {" "}Unsuccessful selections remain selected.
                </>
              ) : null}
            </>
          ) : (
            reasonLabel(result.reason)
          )}
        </Notice>
      ) : null}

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
          if (!busyRef.current) setConfirm(null);
        }}
        onConfirm={() => {
          if (confirm) submit(confirm.value);
        }}
        title={confirm?.confirmTitle ?? "Confirm bulk action"}
        description={confirm?.confirmDescription ?? `This will affect ${count} selected ${noun}.`}
        confirmLabel={confirm?.label ?? "Confirm"}
        tone={confirm?.tone === "danger" ? "danger" : "primary"}
        loading={busy}
      />
    </>
  );
}
