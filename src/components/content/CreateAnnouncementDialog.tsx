"use client";

import { useEffect, useState } from "react";
import { AppDialog } from "@/components/crud/AppDialog";
import { Icon } from "@/components/dashboard/Icon";
import { AnnouncementComposer, type ScopeOption } from "./AnnouncementComposer";

export function CreateAnnouncementDialog({
  action,
  campuses,
  units,
  families,
  dcgGroups,
  programs,
  allowedAudiences,
  defaultAudience,
  defaultCampusId,
  created,
}: {
  action: (formData: FormData) => void | Promise<void>;
  campuses: ScopeOption[];
  units: ScopeOption[];
  families: ScopeOption[];
  dcgGroups: ScopeOption[];
  programs: ScopeOption[];
  allowedAudiences?: string[];
  defaultAudience?: string;
  defaultCampusId?: string;
  created?: boolean;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (created) setOpen(false);
  }, [created]);

  return (
    <>
      <button type="button" className="btn-primary text-xs" onClick={() => setOpen(true)}>
        <Icon name="plus" className="h-3.5 w-3.5" /> Create announcement
      </button>
      <AppDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Create an announcement"
        description="Write the title and content yourself. Audience restrictions are enforced on the server."
        size="2xl"
        variant="drawer"
        bodyClassName="p-0 sm:p-0"
      >
        <AnnouncementComposer
          embedded
          action={action}
          campuses={campuses}
          units={units}
          families={families}
          dcgGroups={dcgGroups}
          programs={programs}
          allowedAudiences={allowedAudiences}
          defaultAudience={defaultAudience}
          defaultCampusId={defaultCampusId}
          onCancel={() => setOpen(false)}
        />
      </AppDialog>
    </>
  );
}
