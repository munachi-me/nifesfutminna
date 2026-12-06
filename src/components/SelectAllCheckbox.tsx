"use client";

import { useRef } from "react";

export function SelectAllCheckbox({ name, label }: { name: string; label: string }) {
  const ref = useRef<HTMLInputElement>(null);

  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      onChange={(event) => {
        const checked = event.currentTarget.checked;
        document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((input) => {
          if (input !== ref.current) input.checked = checked;
        });
      }}
      className="h-4 w-4"
    />
  );
}
