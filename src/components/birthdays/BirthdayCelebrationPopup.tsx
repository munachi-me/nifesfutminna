"use client";

import { useCallback, useState } from "react";
import { dismissBirthdayPopupAction } from "@/app/(member)/actions";
import type { BirthdayCelebration } from "@/modules/birthdays/birthday-celebration.service";
import { BirthdayFlyerPreview } from "./BirthdayFlyerPreview";

export function BirthdayCelebrationPopup({ celebration }: { celebration: BirthdayCelebration }) {
  const [open, setOpen] = useState(true);

  const close = useCallback(() => {
    setOpen(false);
    void dismissBirthdayPopupAction(celebration.occurrenceId);
  }, [celebration.occurrenceId]);

  return (
    <BirthdayFlyerPreview
      celebration={celebration}
      open={open}
      onClose={close}
      eyebrow="A NIFES celebration"
      title={`Happy Birthday, ${celebration.name}!`}
      note="Shown once for this birthday. Your flyer uses only public profile details and can be downloaded or shared from here."
      share
    />
  );
}
