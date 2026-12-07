# Authenticated UI and theming

## Scope

The redesign applies to the authenticated experience only: the member portal under `/dashboard`, `/units`, `/families`, `/dcg`, `/attendance`, `/notifications`, `/profile`, `/settings`, and the unified administration area under `/admin`.

The public website and the authentication screens keep their existing visual identity. Theme variables are scoped to `.app-theme`, so public and auth pages are unaffected even when a member has selected dark mode.

## Shared shell

`src/components/dashboard/DashboardShell.tsx` renders the shared member and admin layout:

- Fixed desktop sidebar with grouped navigation, active-route highlighting, collapse state persisted in `localStorage`, and a mobile drawer with an overlay.
- Sticky top bar with breadcrumb, current page title, theme toggle, notifications and a profile menu.
- Skip-to-content link, semantic `header`, `nav`, `main` and `aside` landmarks, and keyboard-operable controls.
- Permission-aware navigation. The shell never becomes the authorization boundary; server-side services still check every action.

`src/app/(member)/layout.tsx` and `src/app/admin/(protected)/layout.tsx` supply the navigation groups, user summary and unread notification count.

## Theme model

Theme selection is stored in `localStorage` under `nifes-theme` and applied as `data-theme="light|dark"` on the `<html>` element by a small inline script in `src/app/layout.tsx`. The script runs before paint, so the saved theme does not flash on load. With no saved preference the script follows `prefers-color-scheme`.

`src/components/dashboard/ThemeToggle.tsx` updates the attribute and persists the choice. It exposes an accessible button label and shows a sun in dark mode and a moon in light mode.

`src/app/globals.css` defines the application tokens:

- `--app-bg`, `--app-surface`, `--app-surface-muted`, `--app-surface-strong`
- `--app-border`, `--app-text`, `--app-text-secondary`, `--app-text-muted`, `--app-text-subtle`
- `--app-brand-solid`, `--app-brand-solid-hover`, `--app-brand-soft`, `--app-brand-text`
- `--app-accent`, `--app-accent-text`, `--app-link`
- Sidebar, popover and shadow tokens

The `.app-theme` block also maps the legacy Tailwind palette (`slate`, `emerald`, `amber`, `red`, `sky`, `white`) to dark-safe values. This keeps older admin forms and tables readable without rewriting every class at once. New components should use the semantic tokens directly.

## Reusable components

`src/components/ui.tsx` provides `Card`, `PageHeader`, `Stat`, `StatusBadge`, `Notice` and `EmptyState` using the semantic tokens. Authenticated pages use these components for consistent spacing, headings, feedback and empty states. Global `.surface-card`, `.field`, `.field-label`, `.btn-primary`, `.btn-secondary`, `.app-icon-button`, `.app-nav-link` and `.app-popover` classes provide the matching form, table and navigation styles.

## Scrollbars

Scrollbar tracks and corners use a transparent background so the parent surface shows through. The thumb is a low-contrast translucent token colour that adapts to light and dark themes, with a slightly stronger hover state. The same styling is applied globally to page, table, sidebar and popover scrolling.

## Responsive behaviour

- The sidebar is fixed at `lg` and above. Below `lg` it becomes an off-canvas drawer opened from the top bar.
- The desktop sidebar collapses to icon width; the state is stored in `localStorage` under `nifes-sidebar-collapsed`.
- The member dashboard uses a two-column layout on large screens and a single column on mobile.
- Directory surfaces are list-first. Members, forums, units, applications, leadership and attendance render one record per row in a compact table with row action menus. Grid views and profile-card grids were removed.
- The member-facing My Unit and My Family pages list every active member. A List/Grid control switches between compact rows and member cards, and members with multiple units or families get a tab switcher.
- Notification cards use compact rows rather than full-size cards, so a long notification history stays scannable.
- Tables retain horizontal scrolling where a card layout is not appropriate.

## Accessibility

- Every icon-only control has an `aria-label`.
- The active navigation item uses `aria-current="page"`.
- The theme toggle is a native button, so it works with keyboard and screen readers.
- The mobile drawer has an explicit close control and an overlay close control.
- Focus styles come from `:focus-visible` rules in `globals.css`.
- Text contrast is checked against the dark surface tokens; muted text is not used for essential status information.

## Testing

`tests/e2e/theme.spec.ts` covers:

- Theme toggling, `data-theme`, persistence across reloads and navigation.
- Keyboard activation of the theme toggle.
- Public site remaining light while the authenticated area is dark.
- Mobile navigation opening and closing.
- Desktop sidebar collapse and `aria-pressed` state.

The test uses the environment Super Administrator and skips when `SAU`/`SAP` are not configured.

## Extending the UI

1. Use semantic tokens (`var(--app-*)`) instead of raw brand hex values.
2. Use `Card`, `PageHeader`, `Notice`, `EmptyState` and the shared form classes before adding new primitives.
3. Check both themes at desktop and mobile widths.
4. Do not scope new authenticated styles outside `.app-theme`.
5. Do not change authorization to match a navigation change. Navigation visibility is convenience; services remain authoritative.
