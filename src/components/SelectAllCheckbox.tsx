"use client";

import { useEffect, useRef } from "react";

export function SelectAllCheckbox({ name, label }: { name: string; label: string }) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const update = () => {
      if (!ref.current) return;
      const inputs = Array.from(document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)).filter(
        (input) => input !== ref.current,
      );
      const checked = inputs.filter((input) => input.checked).length;
      ref.current.checked = inputs.length > 0 && checked === inputs.length;
      ref.current.indeterminate = checked > 0 && checked < inputs.length;
    };
    update();
    document.addEventListener("change", update);
    return () => document.removeEventListener("change", update);
  }, [name]);

  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      onChange={(event) => {
        const checked = event.currentTarget.checked;
        document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((input) => {
          if (input === ref.current) return;
          input.checked = checked;
          input.dispatchEvent(new Event("change", { bubbles: true }));
        });
      }}
      className="h-4 w-4"
    />
  );
}
