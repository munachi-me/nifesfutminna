"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PUBLIC_NAV } from "@/content/public-nav";

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function PublicDesktopNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main navigation" className="hidden shrink-0 items-center gap-1 lg:flex xl:gap-2">
      {PUBLIC_NAV.map(([label, href]) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`public-nav-link ${active ? "is-active" : ""}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
