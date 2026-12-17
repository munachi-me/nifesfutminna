"use client";

import { useState } from "react";
import { AppDialog } from "@/components/crud/AppDialog";
import { Icon } from "@/components/dashboard/Icon";
import { ProgramComposer } from "./ProgramComposer";
import type { ScopeOption } from "./AnnouncementComposer";

export function CreateProgramDialog({
  action,
  campuses,
  units,
  families,
  dcgGroups,
  defaultCampusId,
}: {
  action: (formData: FormData) => void | Promise<void>;
  campuses: Array<ScopeOption & { key: string }>;
  units: ScopeOption[];
  families: ScopeOption[];
  dcgGroups: ScopeOption[];
  defaultCampusId?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="btn-primary text-xs" onClick={() => setOpen(true)}>
        <Icon name="plus" className="h-3.5 w-3.5" /> Create program
      </button>
      <AppDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Create a program"
        description="Enter the programme details yourself. Cardinal Programs are reference names, not a required list."
        size="2xl"
        variant="drawer"
        bodyClassName="p-0 sm:p-0"
      >
        <ProgramComposer
          embedded
          action={action}
          campuses={campuses}
          units={units}
          families={families}
          dcgGroups={dcgGroups}
          defaultCampusId={defaultCampusId}
          onCancel={() => setOpen(false)}
        />
      </AppDialog>
    </>
  );
}
