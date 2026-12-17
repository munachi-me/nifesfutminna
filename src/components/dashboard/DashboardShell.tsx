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
import { TableSelectionLayer } from "@/components/tables/TableSelectionLayer";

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
  username?: string | null;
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

interface Crumb {
  label: string;
  href?: string;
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
  const accountRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Close the header account menu whenever the route changes.
  useEffect(() => {
    if (accountRef.current) accountRef.current.open = false;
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
  const activeGroup = activeItem ? nav.find((group) => group.items.includes(activeItem)) ?? null : null;
  const pageTitle = activeItem?.label ?? titleFromPath(navPathname);
  const areaLabel = variant === "admin" ? (isSuperAdmin ? "Super Administration" : "Administration") : "Member portal";
  const homeHref = variant === "admin" ? (isSuperAdmin ? "/super-admin" : "/admin") : "/dashboard";
  const logout = variant === "admin" ? (isSuperAdmin ? superAdminLogoutAction : adminLogoutAction) : logoutAction;
  const showProfileLinks = !isSuperAdmin;
  const workspaceMode = workspace?.mode ?? variant;
  const adminOptions = workspace?.adminOptions ?? [];
  const hasWorkspaceSwitch = workspaceMode === "admin" || adminOptions.length > 0;
  const workspaceIcon = workspaceMode === "admin" ? "shield" : "workspace";

  // Breadcrumb trail: workspace root → scope → nav group → current page.
  const crumbs: Crumb[] = [{ label: areaLabel, href: homeHref }];
  if (workspace?.contextLabel && workspace.contextLabel !== areaLabel) {
    crumbs.push({ label: workspace.contextLabel });
  }
  if (activeGroup && activeGroup.label !== pageTitle) {
    crumbs.push({ label: activeGroup.label });
  }
  crumbs.push({ label: pageTitle });
  const lastCrumbIndex = crumbs.length - 1;

  // Header search resolves to the member directory of the active workspace.
  const campusSegment = /^\/(?:admin|super-admin)\/campuses\/([^/]+)/.exec(pathname)?.[1];
  const memberSearchHref = campusSegment
    ? `/${isSuperAdmin ? "super-admin" : "admin"}/campuses/${campusSegment}/members`
    : variant === "admin"
      ? `${isSuperAdmin ? "/super-admin" : "/admin"}/members`
      : "/directory";

  function closeMobileNavigation() {
    setMobileOpen(false);
    menuButtonRef.current?.focus();
  }

  function closeAccountMenu() {
    if (accountRef.current) accountRef.current.open = false;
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
                <div className="space-y-0.5">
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

          <div className={`shrink-0 border-t border-[var(--app-sidebar-border)] py-2.5 ${collapsed ? "px-1.5" : "px-3"}`}>
            {variant === "member" ? (
              <Link
                href="/profile"
                title={collapsed ? `${user.name} · ${user.roleLabel}` : undefined}
                aria-label={collapsed ? `${user.name}, ${user.roleLabel}. Open profile` : undefined}
                className={`flex min-w-0 items-center gap-2 rounded-md px-1 py-1 transition-colors hover:bg-[var(--app-sidebar-hover)] ${collapsed ? "lg:justify-center" : ""}`}
                onClick={closeMobileNavigation}
              >
                <Avatar user={user} size={collapsed ? 28 : 32} />
                <span className={`min-w-0 leading-tight ${collapsed ? "lg:hidden" : ""}`}>
                  <span className="block truncate text-[11px] font-semibold text-[var(--app-sidebar-text)]">{user.name}</span>
                  <span className="block truncate text-[9px] text-[var(--app-sidebar-muted)]">
                    {user.username ? `@${user.username}` : user.roleLabel}
                    {user.contextLabel ? ` · ${user.contextLabel}` : ""}
                  </span>
                </span>
              </Link>
            ) : (
              <p className={`app-sidebar-kicker truncate text-[9px] font-semibold uppercase tracking-[0.14em] ${collapsed ? "lg:hidden" : ""}`}>
                {user.contextLabel ?? user.roleLabel}
              </p>
            )}
          </div>
        </aside>

        <div className={`flex min-h-screen flex-col transition-[padding] duration-200 ${collapsed ? "lg:pl-16" : "lg:pl-64"}`}>
          <header className="app-topbar sticky top-0 z-30 border-b backdrop-blur-xl">
            <div className="flex h-14 items-center gap-1.5 px-3 sm:gap-2 sm:px-5 lg:px-6">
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

              <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
                <ol className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium">
                  {crumbs.map((crumb, index) => {
                    const isLast = index === lastCrumbIndex;
                    const hideOnMobile = !isLast;
                    return (
                      <li
                        key={`${crumb.label}-${index}`}
                        className={`flex min-w-0 items-center gap-1.5 ${hideOnMobile ? "hidden sm:flex" : ""}`}
                      >
                        {index > 0 ? (
                          <span aria-hidden className="hidden shrink-0 text-[var(--app-text-subtle)] opacity-60 sm:inline">
                            /
                          </span>
                        ) : null}
                        {crumb.href && !isLast ? (
                          <Link
                            href={crumb.href}
                            className="truncate text-[var(--app-text-muted)] transition-colors hover:text-[var(--app-text)]"
                          >
                            {crumb.label}
                          </Link>
                        ) : (
                          <span
                            className={`truncate ${isLast ? "font-semibold text-[var(--app-text)]" : "text-[var(--app-text-muted)]"}`}
                            aria-current={isLast ? "page" : undefined}
                          >
                            {crumb.label}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </nav>

              <form action={memberSearchHref} className="app-admin-search hidden md:flex" role="search">
                <Icon name="search" className="h-3.5 w-3.5" />
                <input name="q" placeholder={variant === "admin" ? "Search members" : "Search directory"} aria-label="Search members" />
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

              <details
                ref={accountRef}
                className="app-account relative"
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    closeAccountMenu();
                    menuButtonRef.current?.focus();
                  }
                }}
              >
                <summary
                  aria-label="Account menu"
                  className="app-account-summary flex cursor-pointer list-none items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-[var(--app-surface-muted)] [&::-webkit-details-marker]:hidden"
                >
                  <Avatar user={user} size={28} />
                  {variant === "admin" ? (
                    <span className="hidden min-w-0 leading-tight lg:block">
                      <span className="block max-w-[9rem] truncate text-[12px] font-semibold text-[var(--app-text)]">{user.name}</span>
                      <span className="block max-w-[9rem] truncate text-[10px] text-[var(--app-text-muted)]">{user.roleLabel}</span>
                    </span>
                  ) : null}
                  {variant === "admin" ? (
                    <Icon name="chevron" className="hidden h-3 w-3 shrink-0 -rotate-90 text-[var(--app-text-subtle)] lg:block" />
                  ) : null}
                </summary>
                <div className="app-account-menu absolute right-0 top-[calc(100%+0.45rem)] z-50 w-64 overflow-hidden rounded-xl border border-[var(--app-menu-border)] bg-[var(--app-menu-bg)] p-1 shadow-[var(--app-menu-shadow)]">
                  <div className="border-b border-[var(--app-border)] px-3 py-2.5">
                    <p className="truncate text-xs font-semibold text-[var(--app-text)]">{user.name}</p>
                    <p className="truncate text-[11px] text-[var(--app-text-muted)]">{user.username ? `@${user.username}` : user.email}</p>
                    {user.username ? <p className="truncate text-[10px] text-[var(--app-text-subtle)]">{user.email}</p> : null}
                    <p className="mt-1 truncate text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">
                      {user.contextLabel ?? user.roleLabel}
                    </p>
                  </div>
                  {showProfileLinks ? (
                    <>
                      <Link href="/profile" className="app-menu-item" onClick={closeAccountMenu}>
                        <Icon name="user" className="h-4 w-4" /> My profile
                      </Link>
                      <Link href="/settings" className="app-menu-item" onClick={closeAccountMenu}>
                        <Icon name="settings" className="h-4 w-4" /> Account settings
                      </Link>
                    </>
                  ) : (
                    <Link href={isSuperAdmin ? "/super-admin" : "/admin/settings"} className="app-menu-item" onClick={closeAccountMenu}>
                      <Icon name="settings" className="h-4 w-4" /> System tools
                    </Link>
                  )}
                  <div className="my-1 border-t border-[var(--app-border)]" />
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
          </header>

          <main id="app-main" className={`app-content mx-auto w-full min-w-0 flex-1 px-4 py-4 sm:px-5 lg:px-6 lg:py-5 ${variant === "admin" ? "max-w-[1560px]" : "max-w-[1320px]"}`}>
            {children}
          </main>

          <QueryToasts />
          {variant === "admin" ? <TableSelectionLayer /> : null}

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
  const [failed, setFailed] = useState(false);
  if (user.imageUrl && !failed) {
    return (
      <Image
        src={user.imageUrl}
        alt=""
        width={size}
        height={size}
        unoptimized
        className="shrink-0 rounded-full object-cover ring-1 ring-[var(--app-border)]"
        style={{ width: size, height: size }}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-[var(--app-brand-soft)] text-[10px] font-bold text-[var(--app-brand-text)] ring-1 ring-[var(--app-border)]"
      style={{ width: size, height: size }}
    >
      {initials(user.name)}
    </span>
  );
}
