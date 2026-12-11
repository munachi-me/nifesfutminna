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
import { ProfileImage } from "@/components/media/ProfileImage";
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
  const notificationsHref = notificationDestination({ variant, mode: workspace?.mode, isSuperAdmin });
  const [mobileOpen, setMobileOpen] = useState(false);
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
  const workspaceContext = workspace?.contextLabel ?? areaLabel;

  function closeMobileNavigation() {
    setMobileOpen(false);
    menuButtonRef.current?.focus();
  }

  return (
    <CrudDialogProvider>
      <div className={`app-theme app-theme--${variant} ws-shell`} data-workspace={variant}>
        {sessionUserId ? <SessionGuard userId={sessionUserId} logoutAction={logout} /> : null}
        <a href="#app-main" className="app-skip-link">Skip to content</a>

        {mobileOpen ? (
          <button type="button" className="ws-mobile-backdrop lg:hidden" aria-label="Close navigation" onClick={closeMobileNavigation} />
        ) : null}

        <aside
          id="app-navigation"
          ref={sidebarRef}
          aria-label={`${areaLabel} menu`}
          className={`ws-sidebar ${mobileOpen ? "is-open" : ""}`}
          role={mobileOpen ? "dialog" : undefined}
          aria-modal={mobileOpen ? true : undefined}
        >
          <div className="ws-brand">
            <Link href={homeHref} className="ws-brand-link" onClick={closeMobileNavigation}>
              <span className="ws-brand-mark">
                <Image src="/nifes-logo.png" alt="" width={30} height={30} />
              </span>
              <span className="min-w-0">
                <span className="ws-brand-name">NIFES FUTMinna</span>
                <span className="ws-brand-area">{areaLabel}</span>
              </span>
            </Link>
            <button ref={closeButtonRef} type="button" className="app-icon-button lg:hidden" onClick={closeMobileNavigation} aria-label="Close navigation">
              <Icon name="close" />
            </button>
          </div>

          {workspace ? (
            <div className="ws-workspace-wrap">
              {hasWorkspaceSwitch ? (
                <details className="ws-workspace">
                  <summary className="ws-workspace-trigger" aria-label="Workspace switcher">
                    <span className="ws-workspace-icon"><Icon name={workspaceIcon} className="h-3.5 w-3.5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="ws-workspace-label">{workspace.label}</span>
                      <span className="ws-workspace-context">{workspace.contextLabel ?? "Switch workspace"}</span>
                    </span>
                    <Icon name="chevron" className="ws-chevron" />
                  </summary>
                  <div className="ws-workspace-menu">
                    <p className="ws-menu-label">Workspaces</p>
                    {workspaceMode === "member" ? (
                      <span className="app-menu-item bg-[var(--app-surface-muted)]">
                        <Icon name="workspace" className="h-4 w-4" /> Member portal
                        <Icon name="check" className="ml-auto h-3.5 w-3.5" />
                      </span>
                    ) : workspace.showMemberPortal ? (
                      <form action={returnToMemberWorkspaceAction}>
                        <PendingButton label="Member portal" pendingLabel="Switching workspace…" variant="plain" onClick={closeMobileNavigation} className="app-menu-item w-full text-left">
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
                      <p className="ws-menu-note">No administrative assignment is active on this account.</p>
                    ) : null}
                  </div>
                </details>
              ) : (
                <div className="ws-workspace-trigger is-static">
                  <span className="ws-workspace-icon"><Icon name={workspaceIcon} className="h-3.5 w-3.5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="ws-workspace-label">{workspace.label}</span>
                    <span className="ws-workspace-context">{workspace.contextLabel ?? areaLabel}</span>
                  </span>
                </div>
              )}
            </div>
          ) : null}

          <nav className="ws-nav" aria-label={`${areaLabel} navigation`}>
            {nav.map((group) => (
              <div key={group.label} className="ws-nav-group">
                <p className="ws-nav-group-label">{group.label}</p>
                <div className="ws-nav-items">
                  {group.items.map((item) => {
                    const active = activeItem === item;
                    return (
                      <Link
                        key={`${group.label}-${item.href}`}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`ws-nav-item ${active ? "is-active" : ""}`}
                        onClick={closeMobileNavigation}
                      >
                        <Icon name={item.icon} className="ws-nav-icon" />
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {item.badge ? <span className="ws-nav-badge">{item.badge > 99 ? "99+" : item.badge}</span> : null}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="ws-sidebar-footer">
            <details className="ws-account w-full">
              <summary className="ws-account-trigger" aria-label="Account menu">
                <Avatar user={user} size={32} />
                <span className="ws-sidebar-account-copy">
                  <span className="ws-sidebar-account-name">{user.name}</span>
                  <span className="ws-sidebar-account-role">{user.roleLabel}</span>
                </span>
                <Icon name="chevron" className="ws-account-chevron" />
              </summary>
              <div className="ws-account-menu">
                <div className="ws-account-head">
                  <p className="ws-account-head-name">{user.name}</p>
                  <p className="ws-account-head-email">{user.email}</p>
                  <p className="ws-account-head-context">{user.contextLabel ?? user.roleLabel}</p>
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
                  <PendingButton label="Log out" pendingLabel="Logging out…" variant="plain" className="app-menu-item app-menu-danger w-full text-left">
                    <Icon name="logout" className="h-4 w-4" /> Log out
                  </PendingButton>
                </form>
              </div>
            </details>
          </div>
        </aside>

        <div className="ws-main">
          <header className="ws-topbar">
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

            <nav className="ws-breadcrumbs" aria-label="Breadcrumb">
              <Link href={homeHref}>{areaLabel}</Link>
              <Icon name="chevron" className="ws-breadcrumb-sep" />
              <span className="hidden truncate sm:inline">{workspaceContext}</span>
              <Icon name="chevron" className="ws-breadcrumb-sep hidden sm:block" />
              <span className="ws-breadcrumb-current">{pageTitle}</span>
            </nav>

            {variant === "admin" ? (
              <form action="/admin/members" className="ws-search" role="search">
                <Icon name="search" className="h-3.5 w-3.5" />
                <input name="q" placeholder="Search members" aria-label="Search members" />
                <kbd>↵</kbd>
              </form>
            ) : null}

            <div className="ws-topbar-actions">
              <ThemeToggle />
              <Link
                href={notificationsHref}
                data-notification-destination={notificationsHref}
                className="app-icon-button ws-notification"
                aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
              >
                <Icon name="bell" />
                {unreadCount > 0 ? <span className="ws-notification-badge">{unreadCount > 9 ? "9+" : unreadCount}</span> : null}
              </Link>
              <details className="ws-account">
                <summary className="ws-account-trigger" aria-label="Account menu">
                  <Avatar user={user} size={32} />
                  <span className="ws-account-copy">
                    <span className="ws-account-name">{user.name}</span>
                    <span className="ws-account-role">{user.roleLabel}</span>
                  </span>
                  <Icon name="chevron" className="ws-account-chevron" />
                </summary>
                <div className="ws-account-menu">
                  <div className="ws-account-head">
                    <p className="ws-account-head-name">{user.name}</p>
                    <p className="ws-account-head-email">{user.email}</p>
                    <p className="ws-account-head-context">{user.contextLabel ?? user.roleLabel}</p>
                  </div>
                  {showProfileLinks ? (
                    <>
                      <Link href="/profile" className="app-menu-item"><Icon name="user" className="h-4 w-4" /> My profile</Link>
                      <Link href="/settings" className="app-menu-item"><Icon name="settings" className="h-4 w-4" /> Account settings</Link>
                    </>
                  ) : (
                    <Link href={isSuperAdmin ? "/super-admin" : "/admin/settings"} className="app-menu-item">
                      <Icon name="settings" className="h-4 w-4" /> System tools
                    </Link>
                  )}
                  <form action={logout}>
                    <PendingButton label="Log out" pendingLabel="Logging out…" variant="plain" className="app-menu-item app-menu-danger w-full text-left">
                      <Icon name="logout" className="h-4 w-4" /> Log out
                    </PendingButton>
                  </form>
                </div>
              </details>
            </div>
          </header>

          <main id="app-main" className="ws-content">{children}</main>

          <QueryToasts />

          <footer className="ws-footer">
            <p>© {new Date().getFullYear()} NIFES FUTMinna</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/">Public website</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/contact">Help</Link>
            </div>
          </footer>
        </div>
      </div>
    </CrudDialogProvider>
  );
}

function Avatar({ user, size = 32 }: { user: DashboardUser; size?: number }) {
  return (
    <span
      className="relative shrink-0 overflow-hidden rounded-full border border-[var(--app-border)] bg-[var(--app-surface-muted)]"
      style={{ width: size, height: size }}
    >
      <ProfileImage name={user.name} src={user.imageUrl} sizes={`${size}px`} fit="cover" position="center 24%" />
    </span>
  );
}
