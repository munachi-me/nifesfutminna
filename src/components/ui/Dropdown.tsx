"use client";

import { useState, useEffect, useRef } from "react";
import type { ReactNode } from "react";

export function Dropdown({
  trigger,
  items,
  align = "right",
}: {
  trigger: ReactNode;
  items: { label: string; onClick?: () => void; href?: string; danger?: boolean; icon?: ReactNode }[];
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const dropdownRef = useRef<HTMLDivElement>(null);

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      <div onClick={() => setOpen(!open)}>{trigger}</div>
      {open && (
        <div
          className={`absolute z-50 mt-2 min-w-[180px] rounded-xl border bg-[var(--app-popover)] shadow-xl ${align === "right" ? "right-0" : "left-0"} animate-scale-in`}
          role="menu"
        >
          <div className="py-1.5">
            {items.map((item, index) => (
              <a
                key={index}
                href={item.href}
                onClick={(e) => {
                  if (item.onClick) {
                    e.preventDefault();
                    item.onClick();
                  }
                  setOpen(false);
                }}
                className={`flex items-center gap-2 px-3 py-2 text-sm ${item.danger ? "text-red-600 hover:bg-red-50" : "text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)] hover:text-[var(--app-text)]"} focus:outline-none focus:bg-[var(--app-surface-muted)]`}
                role="menuitem"
              >
                {item.icon && <span className="h-4 w-4 shrink-0">{item.icon}</span>}
                {item.label}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}