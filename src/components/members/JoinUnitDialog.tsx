"use client";

import { useEffect, useState } from "react";
import { AppDialog } from "@/components/crud/AppDialog";
import { Icon } from "@/components/dashboard/Icon";
import { PendingButton } from "@/components/PendingButton";
import { applyToUnitAction, withdrawUnitApplicationAction } from "@/app/(member)/actions";

export interface JoinableUnit {
  id: string;
  name: string;
  headDesignation: string;
  memberCount: number;
  pendingApplicationId?: string;
}

export function JoinUnitDialog({
  units,
  closeSignal,
}: {
  units: JoinableUnit[];
  closeSignal?: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (closeSignal) setOpen(false);
  }, [closeSignal]);

  if (units.length === 0) return null;

  return (
    <>
      <button type="button" className="btn-primary text-xs" onClick={() => setOpen(true)}>
        <Icon name="plus" className="h-3.5 w-3.5" /> Join a Unit
      </button>
      <AppDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Join a unit"
        description="Choose a unit at your campus. The Unit Head reviews every application; pending applications do not affect your general membership."
        size="xl"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {units.map((unit) => (
            <div key={unit.id} className="rounded-xl border border-[var(--app-border)] p-3">
              <p className="text-sm font-semibold text-[var(--app-text)]">{unit.name}</p>
              <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                {unit.headDesignation} · {unit.memberCount} {unit.memberCount === 1 ? "member" : "members"}
              </p>
              <div className="mt-3">
                {unit.pendingApplicationId ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-700">Application pending</span>
                    <form action={withdrawUnitApplicationAction}>
                      <input type="hidden" name="applicationId" value={unit.pendingApplicationId} />
                      <PendingButton label="Withdraw" pendingLabel="Withdrawing…" variant="plain" className="app-link-action text-xs" />
                    </form>
                  </div>
                ) : (
                  <form action={applyToUnitAction} className="flex items-end gap-2">
                    <input type="hidden" name="unitId" value={unit.id} />
                    <input name="note" placeholder="Optional note" className="field mt-0 min-w-0 flex-1 text-xs" />
                    <PendingButton label="Apply" pendingLabel="Applying…" className="px-3 py-2 text-xs" />
                  </form>
                )}
              </div>
            </div>
          ))}
        </div>
      </AppDialog>
    </>
  );
}
