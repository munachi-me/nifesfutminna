"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logoutAction } from "@/app/(auth)/actions";
import { adminLogoutAction } from "@/app/admin/login/actions";
import { Icon, type IconName } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";
import { QueryToasts } from "@/components/ToastProvider";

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
  contextLabel?: string | null;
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

function titleFromPath(pathname: string): string {
  const segment = pathname.split("/").filter(Boolean).pop();
  if (!segment) return "Overview";
  return segment
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function DashboardShell({
  variant,
  nav,
  user,
  unreadCount,
  showAdmin = false,
  showMemberPortal = true,
  isSuperAdmin = false,
  notificationsHref = "/notifications",
  children,
}: {
  variant: "member" | "admin";
  nav: DashboardNavGroup[];
  user: DashboardUser;
  unreadCount: number;
  showAdmin?: boolean;
  showMemberPortal?: boolean;
  isSuperAdmin?: boolean;
  notificationsHref?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileOpen]);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("nifes-sidebar-collapsed") === "true");
    } catch {
      // Storage is optional; the sidebar remains expanded.
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((value) => {
      const next = !value;
      try {
        localStorage.setItem("nifes-sidebar-collapsed", String(next));
      } catch {
        // Storage is optional.
      }
      return next;
    });
  }

  const allItems = nav.flatMap((group) => group.items);
  const activeItem = allItems.find((item) => isActivePath(pathname, item.href));
  const activeGroup = nav.find((group) => group.items.some((item) => isActivePath(pathname, item.href)));
  const pageTitle = activeItem?.label ?? titleFromPath(pathname);
  const areaLabel = variant === "admin" ? "Administration" : "Member portal";
  const homeHref = variant === "admin" ? "/admin" : "/dashboard";
  const logout = variant === "admin" ? adminLogoutAction : logoutAction;
  const showPortalLink = variant === "admin" ? showMemberPortal : showAdmin;
  const portalHref = variant === "admin" ? "/dashboard" : "/admin/login";
  const portalLabel = variant === "admin" ? "Member portal" : "Administration";
  const showProfileLinks = !isSuperAdmin;

  return (
    <div className="app-theme min-h-screen bg-[var(--app-bg)] text-[var(--app-text)]">
      <a href="#app-main" className="app-skip-link">
        Skip to content
      </a>

      {mobileOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        id="app-navigation"
        aria-label={`${areaLabel} menu`}
        className={`app-sidebar fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r transition-[transform,width] duration-200 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "lg:w-[76px]" : "lg:w-72"}`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--app-sidebar-border)] px-4">
          <Link href={homeHref} className="flex min-w-0 items-center gap-3" onClick={() => setMobileOpen(false)}>
            <span className="app-logo grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl">
              <Image src="/nifes-logo.png" alt="" width={34} height={34} />
            </span>
            <span className={`min-w-0 leading-tight ${collapsed ? "lg:hidden" : ""}`}>
              <span className="block truncate font-display text-sm font-extrabold tracking-tight">NIFES FUTMinna</span>
              <span className="app-sidebar-kicker mt-0.5 block truncate text-[9px] font-bold uppercase tracking-[0.18em]">
                {areaLabel}
              </span>
            </span>
          </Link>
          <button
            type="button"
            className="app-icon-button lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className={`app-sidebar-card mx-3 mt-4 rounded-xl border p-3 ${collapsed ? "lg:hidden" : ""}`}>
          <div className="flex items-center gap-3">
            <Avatar user={user} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--app-sidebar-text)]">{user.name}</p>
              <p className="truncate text-[11px] text-[var(--app-sidebar-muted)]">{user.roleLabel}</p>
            </div>
          </div>
          {user.contextLabel || user.campus ? (
            <p className="app-sidebar-kicker mt-2 text-[10px] font-semibold uppercase tracking-[0.14em]">
              {user.contextLabel ?? `${user.campus} campus`}
            </p>
          ) : null}
        </div>

        <nav className="mt-3 flex-1 overflow-y-auto px-3 pb-4" aria-label={`${areaLabel} navigation`}>
          {nav.map((group) => (
            <div key={group.label} className="mb-5">
              <p
                className={`app-sidebar-kicker px-2 pb-1.5 text-[9px] font-extrabold uppercase tracking-[0.18em] ${
                  collapsed ? "lg:hidden" : ""
                }`}
              >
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
                      className={`app-nav-link group flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                        active ? "app-nav-link-active" : ""
                      } ${collapsed ? "lg:justify-center lg:px-2" : ""}`}
                    >
                      <Icon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
                      <span className={`min-w-0 flex-1 truncate ${collapsed ? "lg:hidden" : ""}`}>{item.label}</span>
                      {item.badge ? (
                        <span
                          className={`app-nav-badge grid min-w-5 place-items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            collapsed ? "lg:hidden" : ""
                          }`}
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

        <div className="shrink-0 border-t border-[var(--app-sidebar-border)] p-3">
          {showPortalLink ? (
            <Link
              href={portalHref}
              className={`app-nav-link mb-1 flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                collapsed ? "lg:justify-center lg:px-2" : ""
              }`}
              title={collapsed ? portalLabel : undefined}
            >
              <Icon name={variant === "admin" ? "user" : "shield"} className="h-[18px] w-[18px] shrink-0" />
              <span className={collapsed ? "lg:hidden" : ""}>{portalLabel}</span>
            </Link>
          ) : null}
          <form action={logout}>
            <button
              type="submit"
              className={`app-nav-link flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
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

      <div className={`flex min-h-screen flex-col transition-[padding] duration-200 ${collapsed ? "lg:pl-[76px]" : "lg:pl-72"}`}>
        <header className="app-topbar sticky top-0 z-30 border-b backdrop-blur-xl">
          <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="app-icon-button lg:hidden"
              aria-label="Open navigation"
              aria-controls="app-navigation"
              aria-expanded={mobileOpen}
            >
              <Icon name="menu" />
            </button>
            <button
              type="button"
              onClick={toggleCollapsed}
              className="app-icon-button hidden lg:inline-flex"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-pressed={collapsed}
            >
              <Icon name="panel" />
            </button>

            <div className="min-w-0 flex-1">
              <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--app-text-subtle)] sm:flex">
                <span className="truncate">{activeGroup?.label ?? areaLabel}</span>
                <span aria-hidden>/</span>
                <span className="truncate text-[var(--app-text-secondary)]">{pageTitle}</span>
              </nav>
              <p className="mt-0.5 truncate text-sm font-semibold text-[var(--app-text)]">{pageTitle}</p>
            </div>

            <ThemeToggle />

            {notificationsHref ? (
              <Link
                href={notificationsHref}
                className="app-icon-button relative"
                aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
              >
                <Icon name="bell" />
                {unreadCount > 0 ? (
                  <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-[var(--app-accent)] px-1 text-[9px] font-bold leading-4 text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </Link>
            ) : null}

            <details className="relative">
              <summary className="app-profile-trigger flex cursor-pointer list-none items-center gap-2 rounded-full p-1 pr-2 transition [&::-webkit-details-marker]:hidden">
                <Avatar user={user} size={32} />
                <span className="hidden max-w-32 truncate text-xs font-semibold text-[var(--app-text-secondary)] sm:block">
                  {user.name}
                </span>
                <Icon name="chevron" className="hidden h-4 w-4 rotate-90 text-[var(--app-text-subtle)] sm:block" />
              </summary>
              <div className="app-popover absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border p-1.5 shadow-xl">
                <div className="border-b border-[var(--app-border)] px-3 py-2.5">
                  <p className="truncate text-sm font-semibold text-[var(--app-text)]">{user.name}</p>
                  <p className="truncate text-xs text-[var(--app-text-muted)]">{user.email}</p>
                  <p className="mt-1 truncate text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">
                    {user.roleLabel}
                  </p>
                </div>
                {showProfileLinks ? (
                  <>
                    <Link href="/profile" className="app-menu-item">
                      <Icon name="user" className="h-4 w-4" /> My profile
                    </Link>
                    <Link href="/settings" className="app-menu-item">
                      <Icon name="settings" className="h-4 w-4" /> Account settings
                    </Link>
                  </>
                ) : (
                  <Link href="/admin/system" className="app-menu-item">
                    <Icon name="settings" className="h-4 w-4" /> System tools
                  </Link>
                )}
                {variant === "member" && showAdmin ? (
                  <Link href="/admin" className="app-menu-item">
                    <Icon name="shield" className="h-4 w-4" /> Administration
                  </Link>
                ) : null}
                {variant === "admin" && showPortalLink ? (
                  <Link href="/dashboard" className="app-menu-item">
                    <Icon name="user" className="h-4 w-4" /> Member portal
                  </Link>
                ) : null}
                <form action={logout}>
                  <button type="submit" className="app-menu-item app-menu-danger w-full text-left">
                    <Icon name="logout" className="h-4 w-4" /> Log out
                  </button>
                </form>
              </div>
            </details>
          </div>
        </header>

        <main id="app-main" className="app-content mx-auto w-full max-w-[1500px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>

        <QueryToasts />

        <footer className="app-footer border-t">
          <div className="mx-auto flex max-w-[1500px] flex-col gap-2 px-4 py-4 text-[11px] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>© {new Date().getFullYear()} NIFES FUTMinna. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/">Public website</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/contact">Help</Link>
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
        className="shrink-0 rounded-full object-cover ring-2 ring-[var(--app-sidebar-border)]"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-[var(--app-brand-soft)] text-[11px] font-bold text-[var(--app-brand-text)] ring-1 ring-[var(--app-sidebar-border)]"
      style={{ width: size, height: size }}
    >
      {initials(user.name)}
    </span>
  );
}
