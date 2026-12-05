"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logoutAction } from "@/app/(auth)/actions";
import { adminLogoutAction } from "@/app/admin/login/actions";
import { Icon, type IconName } from "./Icon";

export interface DashboardNavItem {
  label: string;
  href: string;
  icon: IconName;
  badge?: number;
}

export interface DashboardNavGroup {
  label: string;
  items: DashboardNavItem[];
}

export interface DashboardUser {
  name: string;
  email: string;
  roleLabel: string;
  campus?: string | null;
  imageUrl?: string | null;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/dashboard" || href === "/admin") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DashboardShell({
  variant,
  nav,
  user,
  unreadCount,
  showAdmin = false,
  showMemberPortal = true,
  children,
}: {
  variant: "member" | "admin";
  nav: DashboardNavGroup[];
  user: DashboardUser;
  unreadCount: number;
  showAdmin?: boolean;
  showMemberPortal?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const allItems = nav.flatMap((group) => group.items);
  const activeItem = allItems.find((item) => isActivePath(pathname, item.href));
  const areaLabel = variant === "admin" ? "Administration" : "Member portal";
  const homeHref = variant === "admin" ? "/admin" : "/dashboard";
  const logout = variant === "admin" ? adminLogoutAction : logoutAction;
  const showPortalLink = variant === "admin" ? showMemberPortal : showAdmin;

  return (
    <div className="min-h-screen bg-[#f6f7fb] text-slate-900">
      {mobileOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-[#111016]/45 backdrop-blur-[2px] lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-[#17162e] text-white transition-[transform,width] duration-200 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "lg:w-20" : "lg:w-72"}`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
          <Link href={homeHref} className="flex min-w-0 items-center gap-3" onClick={() => setMobileOpen(false)}>
            <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-white">
              <Image src="/nifes-logo.png" alt="" width={34} height={34} />
            </span>
            <span className={`min-w-0 leading-tight ${collapsed ? "lg:hidden" : ""}`}>
              <span className="block truncate font-display text-sm font-extrabold tracking-tight">NIFES FUTMinna</span>
              <span className="mt-0.5 block truncate text-[9px] font-bold uppercase tracking-[0.18em] text-white/45">
                {areaLabel}
              </span>
            </span>
          </Link>
          <button
            type="button"
            className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className={`mx-3 mt-4 rounded-2xl border border-white/10 bg-white/[0.06] p-3 ${collapsed ? "lg:hidden" : ""}`}>
          <div className="flex items-center gap-3">
            <Avatar user={user} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-white/50">{user.roleLabel}</p>
            </div>
          </div>
          {user.campus ? <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">{user.campus} campus</p> : null}
        </div>

        <nav className="mt-3 flex-1 overflow-y-auto px-3 pb-4" aria-label={`${areaLabel} navigation`}>
          {nav.map((group) => (
            <div key={group.label} className="mb-5">
              <p className={`px-2 pb-1.5 text-[9px] font-extrabold uppercase tracking-[0.18em] text-white/35 ${collapsed ? "lg:hidden" : ""}`}>
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActivePath(pathname, item.href);
                  return (
                    <Link
                      key={`${group.label}-${item.href}`}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={`group flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium transition ${
                        active
                          ? "bg-white text-[#17162e] shadow-sm"
                          : "text-white/65 hover:bg-white/10 hover:text-white"
                      } ${collapsed ? "lg:justify-center lg:px-2" : ""}`}
                    >
                      <Icon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
                      <span className={`min-w-0 flex-1 truncate ${collapsed ? "lg:hidden" : ""}`}>{item.label}</span>
                      {item.badge ? (
                        <span
                          className={`grid min-w-5 place-items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            active ? "bg-[#e91e8c] text-white" : "bg-white/15 text-white"
                          } ${collapsed ? "lg:hidden" : ""}`}
                        >
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-3">
          {showPortalLink ? (
            <Link
              href={variant === "admin" ? "/dashboard" : "/admin/login"}
              className={`mb-1 flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium text-white/60 transition hover:bg-white/10 hover:text-white ${
                collapsed ? "lg:justify-center lg:px-2" : ""
              }`}
              title={collapsed ? (variant === "admin" ? "Member portal" : "Administration") : undefined}
            >
              <Icon name={variant === "admin" ? "user" : "shield"} className="h-[18px] w-[18px] shrink-0" />
              <span className={collapsed ? "lg:hidden" : ""}>{variant === "admin" ? "Member portal" : "Administration"}</span>
            </Link>
          ) : null}
          <form action={logout}>
            <button
              type="submit"
              className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium text-white/60 transition hover:bg-white/10 hover:text-white ${
                collapsed ? "lg:justify-center lg:px-2" : ""
              }`}
              title={collapsed ? "Log out" : undefined}
            >
              <Icon name="logout" className="h-[18px] w-[18px] shrink-0" />
              <span className={collapsed ? "lg:hidden" : ""}>Log out</span>
            </button>
          </form>
        </div>
      </aside>

      <div className={`flex min-h-screen flex-col transition-[padding] duration-200 ${collapsed ? "lg:pl-20" : "lg:pl-72"}`}>
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
              aria-label="Open navigation"
            >
              <Icon name="menu" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              className="hidden rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:inline-flex"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <Icon name="panel" />
            </button>

            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                {areaLabel}
              </p>
              <p className="truncate text-sm font-semibold text-slate-900">{activeItem?.label ?? "Overview"}</p>
            </div>

            <Link
              href="/notifications"
              className="relative rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
            >
              <Icon name="bell" />
              {unreadCount > 0 ? (
                <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-[#e91e8c] px-1 text-[9px] font-bold leading-4 text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </Link>

            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full p-1 pr-2 transition hover:bg-slate-100 [&::-webkit-details-marker]:hidden">
                <Avatar user={user} size={32} />
                <span className="hidden max-w-32 truncate text-xs font-semibold text-slate-700 sm:block">{user.name}</span>
                <Icon name="chevron" className="h-4 w-4 rotate-90 text-slate-400" />
              </summary>
              <div className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                <div className="border-b border-slate-100 px-3 py-2.5">
                  <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                </div>
                <Link href="/profile" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                  <Icon name="user" className="h-4 w-4" /> My profile
                </Link>
                <Link href="/settings" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                  <Icon name="settings" className="h-4 w-4" /> Account settings
                </Link>
                {variant === "member" && showAdmin ? (
                  <Link href="/admin" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                    <Icon name="shield" className="h-4 w-4" /> Administration
                  </Link>
                ) : null}
                <form action={logout}>
                  <button type="submit" className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50">
                    <Icon name="logout" className="h-4 w-4" /> Log out
                  </button>
                </form>
              </div>
            </details>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>

        <footer className="border-t border-slate-200/80 bg-white/60">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-4 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>© {new Date().getFullYear()} NIFES FUTMinna. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/" className="hover:text-slate-900">Public website</Link>
              <Link href="/privacy" className="hover:text-slate-900">Privacy</Link>
              <Link href="/contact" className="hover:text-slate-900">Help</Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

function Avatar({ user, size = 36 }: { user: DashboardUser; size?: number }) {
  if (user.imageUrl) {
    return (
      <Image
        src={user.imageUrl}
        alt=""
        width={size}
        height={size}
        unoptimized
        className="shrink-0 rounded-full object-cover ring-2 ring-white/20"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-[#e91e8c]/20 text-[11px] font-bold text-white ring-1 ring-white/20"
      style={{ width: size, height: size }}
    >
      {initials(user.name)}
    </span>
  );
}
