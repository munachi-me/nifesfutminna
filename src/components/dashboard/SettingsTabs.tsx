"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SettingsTabs({
  tabs,
}: {
  tabs: { label: string; href: string }[];
}) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1" aria-label="Settings sections">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              active ? "bg-[#17162e] text-white" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
