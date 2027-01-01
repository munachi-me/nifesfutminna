"use client";

import { useState } from "react";
import { Icon } from "@/components/dashboard/Icon";
import { BirthdayNoteComposer } from "./BirthdayNoteComposer";

export function BirthdayNoteAction({
  recipientId,
  recipientName,
}: {
  recipientId: string;
  recipientName: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen(true);
        }}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--app-border-strong)] bg-[var(--app-surface)] px-3 py-1.5 text-[10px] font-bold text-[var(--app-brand-text)] transition hover:bg-[var(--app-brand-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand)]"
        aria-label={`Send a birthday note to ${recipientName}`}
      >
        <Icon name="mail" className="h-3.5 w-3.5" /> Write a note
      </button>
      <BirthdayNoteComposer open={open} onClose={() => setOpen(false)} recipientId={recipientId} recipientName={recipientName} />
    </>
  );
}
