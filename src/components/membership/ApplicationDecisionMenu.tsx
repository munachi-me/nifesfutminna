"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AppDialog } from "@/components/crud/AppDialog";
import { RowActionGroupLabel, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";
import {
  decideFamilyApplicationInlineAction,
  decideMembershipExitInlineAction,
  decideUnitApplicationInlineAction,
} from "@/app/admin/actions";

type Kind = "unit" | "forum" | "exit";
type Decision = "APPROVED" | "REJECTED" | "DECLINED";

const ERROR_MESSAGES: Record<string, string> = {
  FORBIDDEN: "You do not have permission to decide this application.",
  NOT_FOUND: "This application no longer exists.",
  ALREADY_DECIDED: "This application has already been decided.",
  UNIT_NOT_FOUND: "The unit no longer exists.",
  FAMILY_NOT_FOUND: "The forum no longer exists.",
  MEMBERSHIP_EXISTS: "The member already belongs to this group.",
  CAPACITY_REACHED: "This group has reached its member limit.",
  INVALID_DECISION: "Choose a valid decision.",
};

function messageFor(reason: string): string {
  return ERROR_MESSAGES[reason] ?? `The decision could not be saved (${reason}).`;
}

export function ApplicationDecisionMenu({
  kind,
  applicationId,
  campusKey,
  returnTo,
  applicantName,
}: {
  kind: Kind;
  applicationId: string;
  campusKey?: string;
  returnTo: string;
  applicantName: string;
}) {
  const router = useRouter();
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const noun = kind === "exit" ? "exit request" : kind === "unit" ? "unit application" : "forum application";
  const approveLabel = kind === "exit" ? "Approve exit" : "Approve";
  const rejectLabel = kind === "exit" ? "Decline" : "Reject";

  function choose(next: Decision) {
    setDecision(next);
    setReason("");
    setError(null);
  }

  function submit() {
    if (!decision) return;
    const form = new FormData();
    form.set(kind === "exit" ? "requestId" : "applicationId", applicationId);
    if (campusKey) form.set("campusKey", campusKey);
    form.set("decision", decision);
    form.set("reason", reason);
    form.set("returnTo", returnTo);
    setError(null);
    startTransition(async () => {
      const action = kind === "unit"
        ? decideUnitApplicationInlineAction
        : kind === "forum"
          ? decideFamilyApplicationInlineAction
          : decideMembershipExitInlineAction;
      const result = await action(form);
      if (!result.ok) {
        setError(messageFor(result.reason));
        return;
      }
      setDecision(null);
      router.refresh();
    });
  }

  return (
    <>
      <RowActionMenu label={`${noun} actions for ${applicantName}`}>
        <RowActionGroupLabel>Decision</RowActionGroupLabel>
        <button type="button" role="menuitem" className="app-menu-item app-menu-positive w-full justify-start" onClick={() => choose("APPROVED")}>
          <Icon name="check" className="h-4 w-4 shrink-0" />
          <span className="min-w-0 truncate">{approveLabel}</span>
        </button>
        <RowActionSeparator />
        <button type="button" role="menuitem" className="app-menu-item app-menu-danger w-full justify-start" onClick={() => choose(kind === "exit" ? "DECLINED" : "REJECTED")}>
          <Icon name="close" className="h-4 w-4 shrink-0" />
          <span className="min-w-0 truncate">{rejectLabel}</span>
        </button>
      </RowActionMenu>

      <AppDialog
        open={decision !== null}
        onClose={() => {
          if (!pending) setDecision(null);
        }}
        title={`${decision === "APPROVED" ? approveLabel : rejectLabel} ${noun}`}
        description={`${applicantName} · this decision is recorded immediately and the applicant is notified.`}
        size="sm"
        busy={pending}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setDecision(null)} disabled={pending}>
              Cancel
            </button>
            <button
              type="button"
              className={decision === "APPROVED" ? "btn-primary" : "btn-danger"}
              onClick={submit}
              disabled={pending}
              aria-busy={pending || undefined}
            >
              {pending ? (
                <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current/30 border-t-current" aria-hidden />
              ) : null}
              {pending ? "Saving…" : decision === "APPROVED" ? approveLabel : rejectLabel}
            </button>
          </>
        }
      >
        <label className="field-label">
          Decision note (optional)
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            className="field"
            placeholder={decision === "APPROVED" ? "Optional note for the record" : "Reason for the applicant"}
          />
        </label>
        {error ? (
          <p role="alert" className="mt-3 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-soft)] px-3 py-2 text-xs leading-5 text-[var(--app-danger-text)]">
            {error}
          </p>
        ) : null}
      </AppDialog>
    </>
  );
}
