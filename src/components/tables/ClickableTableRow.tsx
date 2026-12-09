"use client";

import { useRouter } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";

function isInteractive(target: EventTarget | null): boolean {
  return target instanceof Element &&
    Boolean(target.closest("a, button, input, select, textarea, label, summary, details, [data-row-control]"));
}

export function ClickableTableRow({
  href,
  children,
  className = "",
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  const router = useRouter();

  function navigate(event: MouseEvent<HTMLTableRowElement>) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (window.getSelection()?.toString()) return;
    if (isInteractive(event.target)) return;
    router.push(href);
  }

  return (
    <tr className={`app-row-clickable ${className}`.trim()} onClick={navigate}>
      {children}
    </tr>
  );
}
