# Authenticated UI and theming

## Scope

The authenticated experience covers the member portal, the administration area, and Super Administrator workspaces. Shared patterns live in `src/components/dashboard/DashboardShell.tsx`; member and admin layouts provide their own navigation, workspace context, and unread count.

The public website keeps a distinct visual system. Member, admin, and Super Administrator sign-in pages use the shared authentication components in `src/components/auth/`, separate from the authenticated application theme.

## Shared shell

`DashboardShell` renders the member and admin workspace chrome:

- A fixed desktop sidebar with grouped, icon-led navigation, active-route highlighting, and a persisted collapsed state.
- A workspace switcher when the signed-in account has multiple contexts.
- An account control anchored at the bottom of the sidebar, with profile, settings, system tools, and sign-out actions as appropriate to the current workspace.
- A sticky top bar with the page title, theme control, and notifications. Administration also includes a member search field at wider breakpoints.
- A skip-to-content link and semantic navigation, header, main, and sidebar landmarks.
- Permission-aware navigation. The shell is not an authorization boundary; server-side services still check every action.

`src/app/(member)/layout.tsx` and `src/app/admin/(protected)/layout.tsx` supply the shell's navigation, user summary, workspace context, and unread notification count.

## Theme model

Theme selection is stored in `localStorage` under `nifes-theme` and applied as `data-theme="light|dark"` on the `<html>` element by a small inline script in `src/app/layout.tsx`. The script runs before paint to avoid a saved-theme flash. With no saved preference, it follows `prefers-color-scheme`.

`src/components/dashboard/ThemeToggle.tsx` updates the attribute and persists the choice. Its button has an accessible name and shows a sun in dark mode and a moon in light mode.

`src/app/globals.css` defines the application tokens, including surfaces, text, borders, brand and accent colors, focus, sidebar, popover, and shadow values. The member and admin variants provide distinct light and dark palettes. Legacy Tailwind color mappings keep older forms and tables readable; new authenticated components should use semantic `--app-*` tokens.

## Reusable components and notifications

`src/components/ui.tsx` provides `Card`, `PageHeader`, `Stat`, `StatusBadge`, `Notice`, and `EmptyState`. Shared form, button, navigation, panel, and table styles are defined in `globals.css`.

The member inbox at `/notifications` uses compact rows to keep long histories scannable. Its All and Unread filters show their respective totals; unread items have a visible status label, timestamp, category, and available Open and Mark read actions. The inbox caps each result list at 100 items and reports how many of the total are currently shown.

## Responsive behaviour

- At `lg` and above, the sidebar is fixed and can collapse to icon width. The state is stored in `localStorage` under `nifes-sidebar-collapsed`.
- Below `lg`, the sidebar becomes an off-canvas drawer opened from the top bar.
- Member dashboards use a two-column layout on large screens and a single column on mobile.
- Directory surfaces are list-first. Members, forums, units, applications, leadership and attendance render one record per row in a compact table with row action menus. Grid views and profile-card grids were removed.
- The member-facing My Unit and My Forum pages list every active member and use tabs when a member has multiple affiliations.
- Notification cards use compact rows rather than full-size cards, so a long notification history stays scannable.
- Tables retain horizontal scrolling where a card layout is not appropriate.

## Accessibility

- Icon-only controls have accessible names, and the active navigation link uses `aria-current="page"`.
- The mobile drawer locks background scrolling, exposes modal semantics while open, moves focus into the drawer, contains keyboard focus, and returns focus to its opener when dismissed. Escape, the close button, the backdrop, and navigation actions close it.
- Focus-visible styles and reduced-motion handling are defined in `globals.css`.
- Essential status information is not communicated by color alone.

## Testing

`tests/e2e/theme.spec.ts` covers theme toggling and persistence, the public site's theme isolation, mobile navigation open/close, and desktop sidebar collapse. It uses the environment Super Administrator and skips when `SAU`/`SAP` are not configured.

## Extending the UI

1. Prefer semantic `var(--app-*)` tokens over raw color values for authenticated components.
2. Reuse the shared page, card, notice, empty-state, and form primitives before introducing new ones.
3. Check light and dark themes at desktop and mobile widths, including keyboard-only operation of navigation.
4. Keep authenticated styles scoped to `.app-theme` and auth/public styles in their own visual systems.
5. Do not change authorization to match a navigation change. Navigation visibility is a convenience; server-side services remain authoritative.
