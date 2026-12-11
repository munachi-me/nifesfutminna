"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logoutAction } from "@/app/(auth)/actions";
import { adminLogoutAction } from "@/app/admin/login/actions";
import { superAdminLogoutAction } from "@/app/super-admin/login/actions";
import { enterAdminWorkspaceAction, returnToMemberWorkspaceAction, switchAdminContextAction } from "@/app/workspace-actions";
import { Icon, type IconName } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";
import { QueryToasts } from "@/components/ToastProvider";
import { CrudDialogProvider } from "@/components/crud/CrudDialogProvider";
import { PendingButton } from "@/components/PendingButton";
import { canonicalNavPath, getActiveHref } from "@/lib/navigation/active-path";
import { notificationDestination } from "@/lib/dashboard/notification-destination";
import { SessionGuard } from "@/components/auth/SessionGuard";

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

export interface WorkspaceOption {
  assignmentId: string;
  label: string;
}

export interface DashboardWorkspace {
  mode: "member" | "admin";
  label: string;
  contextLabel?: string | null;
  adminOptions: WorkspaceOption[];
  currentAssignmentId?: string | null;
  showMemberPortal: boolean;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function titleFromPath(pathname: string): string {
  if (pathname === "/admin" || pathname === "/dashboard") return "Overview";
  if (pathname === "/admin/system" || pathname === "/super-admin") return "Control centre";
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
  workspace,
  isSuperAdmin = false,
  sessionUserId,
  children,
}: {
  variant: "member" | "admin";
  nav: DashboardNavGroup[];
  user: DashboardUser;
  unreadCount: number;
  workspace?: DashboardWorkspace;
  isSuperAdmin?: boolean;
  sessionUserId?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const notificationsHref = notificationDestination({
    variant,
    mode: workspace?.mode,
    isSuperAdmin,
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
        menuButtonRef.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !sidebarRef.current) return;

      const focusable = Array.from(
        sidebarRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), summary, input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) {
        event.preventDefault();
        closeButtonRef.current?.focus();
      } else if (event.shiftKey && (document.activeElement === first || !sidebarRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !sidebarRef.current.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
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
  const navPathname = canonicalNavPath(pathname);
  const activeHref = getActiveHref(navPathname, allItems.map((item) => item.href));
  const activeItem = activeHref ? allItems.find((item) => item.href === activeHref) ?? null : null;
  const pageTitle = activeItem?.label ?? titleFromPath(navPathname);
  const areaLabel = variant === "admin" ? "Administration" : "Member portal";
  const homeHref = variant === "admin" ? "/admin" : "/dashboard";
  const logout = variant === "admin" ? (isSuperAdmin ? superAdminLogoutAction : adminLogoutAction) : logoutAction;
  const showProfileLinks = !isSuperAdmin;
  const workspaceMode = workspace?.mode ?? variant;
  const adminOptions = workspace?.adminOptions ?? [];
  const hasWorkspaceSwitch = workspaceMode === "admin" || adminOptions.length > 0;
  const workspaceIcon = workspaceMode === "admin" ? "shield" : "workspace";

  function closeMobileNavigation() {
    setMobileOpen(false);
    menuButtonRef.current?.focus();
  }

  return (
    <CrudDialogProvider>
      <div className={`app-theme app-theme--${variant} min-h-screen bg-[var(--app-bg)] text-[var(--app-text)]`} data-workspace={variant}>
      {sessionUserId ? <SessionGuard userId={sessionUserId} logoutAction={logout} /> : null}
      <a href="#app-main" className="app-skip-link">
        Skip to content
      </a>

      {mobileOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/55 lg:hidden"
          aria-label="Close navigation"
          onClick={closeMobileNavigation}
        />
      ) : null}

      <aside
        id="app-navigation"
        ref={sidebarRef}
        aria-label={`${areaLabel} menu`}
        className={`app-sidebar fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r transition-[transform,width] duration-200 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "lg:w-16" : "lg:w-64"}`}
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen ? true : undefined}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--app-sidebar-border)] px-3">
          <Link href={homeHref} className="flex min-w-0 items-center gap-2.5" onClick={closeMobileNavigation}>
            <span className="app-logo grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-md">
              <Image src="/nifes-logo.png" alt="" width={30} height={30} />
            </span>
            <span className={`min-w-0 leading-tight ${collapsed ? "lg:hidden" : ""}`}>
              <span className="block truncate font-display text-[13px] font-extrabold tracking-tight">NIFES FUTMinna</span>
              <span className="app-sidebar-kicker mt-0.5 block truncate text-[9px] font-semibold uppercase tracking-[0.14em]">
                {areaLabel}
              </span>
            </span>
          </Link>
          <button
            ref={closeButtonRef}
            type="button"
            className="app-icon-button lg:hidden"
            onClick={closeMobileNavigation}
            aria-label="Close navigation"
          >
            <Icon name="close" />
          </button>
        </div>

        {workspace ? (
          <div className={`shrink-0 border-b border-[var(--app-sidebar-border)] p-2 ${collapsed ? "lg:px-1" : ""}`}>
            {hasWorkspaceSwitch ? (
              <details className="app-workspace group/workspace">
                <summary className={`app-workspace-trigger ${collapsed ? "lg:justify-center lg:px-1" : ""}`} aria-label="Workspace switcher">
                  <span className="app-workspace-icon grid h-7 w-7 shrink-0 place-items-center rounded-md">
                    <Icon name={workspaceIcon} className="h-3.5 w-3.5" />
                  </span>
                  <span className={`min-w-0 flex-1 ${collapsed ? "lg:hidden" : ""}`}>
                    <span className="block truncate text-[11px] font-semibold text-[var(--app-sidebar-text)]">{workspace.label}</span>
                    <span className="block truncate text-[9px] text-[var(--app-sidebar-muted)]">{workspace.contextLabel ?? "Switch workspace"}</span>
                  </span>
                  <Icon name="chevron" className={`h-3 w-3 shrink-0 rotate-90 text-[var(--app-sidebar-kicker)] ${collapsed ? "lg:hidden" : ""}`} />
                </summary>
                <div className={`app-workspace-menu ${collapsed ? "app-workspace-menu-collapsed" : ""}`}>
                  <p className="px-3 pb-1 pt-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--app-text-subtle)]">Workspaces</p>
                  {workspaceMode === "member" ? (
                    <span className="app-menu-item bg-[var(--app-surface-muted)]">
                      <Icon name="workspace" className="h-4 w-4" /> Member portal
                      <Icon name="check" className="ml-auto h-3.5 w-3.5" />
                    </span>
                  ) : workspace.showMemberPortal ? (
                    <form action={returnToMemberWorkspaceAction}>
                      <PendingButton
                        label="Member portal"
                          pendingLabel="Switching workspace…"
                        variant="plain"
                        onClick={closeMobileNavigation}
                        className="app-menu-item w-full text-left"
                      >
                        <Icon name="workspace" className="h-4 w-4" /> Member portal
                      </PendingButton>
                    </form>
                  ) : null}
                  {adminOptions.map((option) => {
                    const active = workspaceMode === "admin" && workspace.currentAssignmentId === option.assignmentId;
                    return (
                      <form key={option.assignmentId} action={workspaceMode === "admin" ? switchAdminContextAction : enterAdminWorkspaceAction}>
                        <input type="hidden" name="assignmentId" value={option.assignmentId} />
                        <PendingButton
                          label={option.label}
                            pendingLabel="Switching workspace…"
                          variant="plain"
                          onClick={closeMobileNavigation}
                          className={`app-menu-item w-full text-left ${active ? "bg-[var(--app-surface-muted)]" : ""}`}
                        >
                          <Icon name="shield" className="h-4 w-4 shrink-0" />
                          <span className="min-w-0 flex-1 truncate">{option.label}</span>
                          {active ? <Icon name="check" className="h-3.5 w-3.5 shrink-0" /> : null}
                        </PendingButton>
                      </form>
                    );
                  })}
                  {workspaceMode === "member" && adminOptions.length === 0 ? (
                    <p className="px-3 py-2 text-[11px] leading-5 text-[var(--app-text-muted)]">No administrative assignment is active on this account.</p>
                  ) : null}
                </div>
              </details>
            ) : (
              <div className={`flex items-center gap-2 rounded-md px-1.5 py-1.5 ${collapsed ? "lg:justify-center" : ""}`}>
                <span className="app-workspace-icon grid h-7 w-7 shrink-0 place-items-center rounded-md">
                  <Icon name={workspaceIcon} className="h-3.5 w-3.5" />
                </span>
                <span className={`min-w-0 ${collapsed ? "lg:hidden" : ""}`}>
                  <span className="block truncate text-[11px] font-semibold text-[var(--app-sidebar-text)]">{workspace.label}</span>
                  <span className="block truncate text-[9px] text-[var(--app-sidebar-muted)]">{workspace.contextLabel ?? areaLabel}</span>
                </span>
              </div>
            )}
          </div>
        ) : null}

        <nav className="min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label={`${areaLabel} navigation`}>
          {nav.map((group, groupIndex) => (
            <div key={group.label} className={groupIndex > 0 ? "mt-4" : ""}>
              <p
                className={`app-sidebar-kicker px-2 pb-1.5 text-[9px] font-bold uppercase tracking-[0.14em] ${
                  collapsed ? "lg:hidden" : ""
                }`}
              >
                {group.label}
              </p>
              <div className="space-y-px">
                {group.items.map((item) => {
                  const active = activeItem === item;
                  return (
                    <Link
                      key={`${group.label}-${item.href}`}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={`app-nav-link group flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] font-medium transition ${
                        active ? "app-nav-link-active" : ""
                      } ${collapsed ? "lg:justify-center lg:px-2" : ""}`}
                      onClick={closeMobileNavigation}
                    >
                      <Icon name={item.icon} className="h-4 w-4 shrink-0" />
                      <span className={`min-w-0 flex-1 truncate ${collapsed ? "lg:hidden" : ""}`}>{item.label}</span>
                      {item.badge ? (
                        <span
                          className={`app-nav-badge grid min-w-4 place-items-center rounded px-1 py-0.5 text-[9px] font-bold ${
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

        <div className="relative shrink-0 border-t border-[var(--app-sidebar-border)] p-2">
          <details className="group/account relative">
            <summary className="app-account-trigger cursor-pointer list-none [&::-webkit-details-marker]:hidden" aria-label="Account menu">
              <Avatar user={user} size={30} />
              <span className={`min-w-0 flex-1 text-left ${collapsed ? "lg:hidden" : ""}`}>
                <span className="block truncate text-[12px] font-semibold text-[var(--app-sidebar-text)]">{user.name}</span>
                <span className="block truncate text-[10px] text-[var(--app-sidebar-muted)]">{user.roleLabel}</span>
              </span>
              <Icon name="chevron" className={`h-3.5 w-3.5 shrink-0 -rotate-90 text-[var(--app-sidebar-kicker)] ${collapsed ? "lg:hidden" : ""}`} />
            </summary>
            <div className={`app-account-menu ${collapsed ? "app-account-menu-collapsed" : ""}`}>
              <div className="border-b border-[var(--app-border)] px-3 py-2">
                <p className="truncate text-xs font-semibold text-[var(--app-text)]">{user.name}</p>
                <p className="truncate text-[11px] text-[var(--app-text-muted)]">{user.email}</p>
                <p className="mt-1 truncate text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">
                  {user.contextLabel ?? user.roleLabel}
                </p>
              </div>
              {showProfileLinks ? (
                <>
                  <Link href="/profile" className="app-menu-item" onClick={closeMobileNavigation}>
                    <Icon name="user" className="h-4 w-4" /> My profile
                  </Link>
                  <Link href="/settings" className="app-menu-item" onClick={closeMobileNavigation}>
                    <Icon name="settings" className="h-4 w-4" /> Account settings
                  </Link>
                </>
              ) : (
                <Link href={isSuperAdmin ? "/super-admin" : "/admin/settings"} className="app-menu-item" onClick={closeMobileNavigation}>
                  <Icon name="settings" className="h-4 w-4" /> System tools
                </Link>
              )}
              <form action={logout}>
                <PendingButton
                  label="Log out"
                    pendingLabel="Logging out…"
                  variant="plain"
                  className="app-menu-item app-menu-danger w-full text-left"
                >
                  <Icon name="logout" className="h-4 w-4" /> Log out
                </PendingButton>
              </form>
            </div>
          </details>
        </div>
      </aside>

      <div className={`flex min-h-screen flex-col transition-[padding] duration-200 ${collapsed ? "lg:pl-16" : "lg:pl-64"}`}>
        <header className="app-topbar sticky top-0 z-30 border-b backdrop-blur-xl">
          {variant === "admin" ? (
            <div className="flex h-14 items-center gap-2 px-3 sm:px-5 lg:px-6">
              <button
                type="button"
                ref={menuButtonRef}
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
                <div className="flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">
                  <span className="truncate">Administration</span>
                  <span aria-hidden>/</span>
                  <span className="truncate text-[var(--app-text-muted)]">{workspace?.contextLabel ?? "Workspace"}</span>
                </div>
                <p className="truncate text-[13px] font-semibold text-[var(--app-text)]">{pageTitle}</p>
              </div>

              <form action="/admin/members" className="app-admin-search hidden md:flex" role="search">
                <Icon name="search" className="h-3.5 w-3.5" />
                <input name="q" placeholder="Search members" aria-label="Search members" />
                <kbd className="app-kbd">↵</kbd>
              </form>

              <ThemeToggle />
              <Link
                href={notificationsHref}
                data-notification-destination={notificationsHref}
                className="app-icon-button relative"
                aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
              >
                  <Icon name="bell" />
                  {unreadCount > 0 ? (
                    <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded bg-[var(--app-accent)] px-1 text-[9px] font-bold leading-4 text-white">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  ) : null}
                </Link>
            </div>
          ) : (
            <div className="flex h-14 items-center gap-2 px-3 sm:px-5 lg:px-7">
              <button
                type="button"
                ref={menuButtonRef}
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
                <p className="truncate text-sm font-semibold text-[var(--app-text)]">{pageTitle}</p>
                <p className="hidden truncate text-[10px] font-medium text-[var(--app-text-subtle)] sm:block">Member portal</p>
              </div>

              <ThemeToggle />
              <Link
                href={notificationsHref}
                data-notification-destination={notificationsHref}
                className="app-icon-button relative"
                aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
              >
                  <Icon name="bell" />
                  {unreadCount > 0 ? (
                    <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded bg-[var(--app-accent)] px-1 text-[9px] font-bold leading-4 text-white">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  ) : null}
                </Link>
            </div>
          )}
        </header>

        <main id="app-main" className={`app-content mx-auto w-full min-w-0 flex-1 px-4 py-4 sm:px-5 lg:px-6 lg:py-5 ${variant === "admin" ? "max-w-[1560px]" : "max-w-[1320px]"}`}>
          {children}
        </main>

        <QueryToasts />

        <footer className="app-footer border-t">
          <div className={`mx-auto flex w-full flex-col gap-1.5 px-4 py-3 text-[10px] sm:flex-row sm:items-center sm:justify-between sm:px-5 lg:px-7 ${variant === "admin" ? "max-w-[1560px]" : "max-w-[1320px]"}`}>
            <p>© {new Date().getFullYear()} NIFES FUTMinna</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/">Public website</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/contact">Help</Link>
            </div>
          </div>
        </footer>
      </div>
      </div>
    </CrudDialogProvider>
  );
}

function Avatar({ user, size = 32 }: { user: DashboardUser; size?: number }) {
  if (user.imageUrl) {
    return (
      <Image
        src={user.imageUrl}
        alt=""
        width={size}
        height={size}
        unoptimized
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-[var(--app-sidebar-hover)] text-[10px] font-bold text-[var(--app-sidebar-text)]"
      style={{ width: size, height: size }}
    >
      {initials(user.name)}
    </span>
  );
}
