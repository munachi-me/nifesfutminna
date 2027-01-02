# Authenticated UI and theming

## Scope

The authenticated experience covers the member portal, the administration area, and Super Administrator workspaces. Shared patterns live in `src/components/dashboard/DashboardShell.tsx`; member and admin layouts provide their own navigation, workspace context, and unread count.

The public website keeps a distinct visual system. Member, admin, and Super Administrator sign-in pages use the shared authentication components in `src/components/auth/`, separate from the authenticated application theme.

## Shared shell

`DashboardShell` renders the member and admin workspace chrome:

- A fixed desktop sidebar with grouped, icon-led navigation, active-route highlighting, and a persisted collapsed state.
- A workspace switcher when the signed-in account has multiple contexts.
- An account control anchored at the bottom of the sidebar, with profile, settings, system tools, and sign-out actions as appropriate to the current workspace.
- A sticky top bar with the page title, theme control, and notifications. Administration also includes a member search field at wider breakpoints. The notification bell resolves through `notificationDestination()` from the active workspace: `/notifications`, `/admin/notifications` or `/super-admin/system/notifications`.
- A skip-to-content link and semantic navigation, header, main, and sidebar landmarks.
- Permission-aware navigation. The shell is not an authorization boundary; server-side services still check every action.

`src/app/(member)/layout.tsx` and `src/app/admin/(protected)/layout.tsx` supply the shell's navigation, user summary, workspace context, and unread notification count.

## Authentication surface

`AuthShell` uses a fixed split composition: an image panel and a form panel. The page is locked to the viewport height (`100dvh`) and does not scroll. The form panel owns a single internal scroll region (`auth-form-scroll`), so a long registration form or an open on-screen keyboard never pushes the image panel or page chrome out of place. The form header and title remain in the form card; the card is centred when it is shorter than the viewport and scrolls when it is taller.

Auth pages use the public warm palette (`#f3efe6` page, `#faf7f0` card, `#111016` primary action, `#c2186f` accent) and the same display/sans typography. Dark-theme overrides are scoped to `.auth-page`, so a saved dark preference keeps readable card, label, input, copy and link colours without changing the public site.

## Theme model

Theme selection is stored in `localStorage` under `nifes-theme` and applied as `data-theme="light|dark"` on the `<html>` element by a small inline script in `src/app/layout.tsx`. The script runs before paint to avoid a saved-theme flash. With no saved preference, it follows `prefers-color-scheme`.

`src/components/dashboard/ThemeToggle.tsx` updates the attribute and persists the choice. Its button has an accessible name and shows a sun in dark mode and a moon in light mode.

`src/app/globals.css` defines the application tokens, including surfaces, text, borders, brand and accent colors, focus, sidebar, popover, and shadow values. The member and admin variants provide distinct light and dark palettes. Legacy Tailwind color mappings keep older forms and tables readable; new authenticated components should use semantic `--app-*` tokens.

## Native app theme model

The Expo app has its own theme provider in `apps/mobile/src/theme-context.tsx`.
It stores `light`, `dark` or `system` in SecureStore under
`nifes.mobile.themeMode`, resolves the system scheme with `useColorScheme`, and
updates the Android navigation bar through `expo-system-ui`.

`apps/mobile/src/theme.ts` defines the shared `ThemeColors` contract and the
light and dark palettes. Screens use `useTheme()` for colours and
`useThemedStyles(createStyles)` for memoised StyleSheet factories. Do not import
the static palette directly in new native screens.

The native theme is independent of the web theme. The web reads
`nifes-theme` from `localStorage`; the app reads SecureStore. Both follow the
same brand, accent and semantic naming so the two surfaces stay visually
consistent.

## Reusable components and notifications

`src/components/ui.tsx` provides `Card`, `PageHeader`, `Stat`, `StatusBadge`, `Notice`, and `EmptyState`. Shared form, button, navigation, panel, and table styles are defined in `globals.css`.

The member inbox at `/notifications` uses compact, full-width row buttons to keep long histories scannable. Each row shows the title, a one-line ellipsised preview, category and timestamp; opening a row displays the complete message in `NotificationDetailDialog` and marks it read. The All and Unread filters show their respective totals. The inbox caps each result list at 100 items and reports how many of the total are currently shown.

The Super Administrator notification history and email-delivery pages remain tables. They use compact rows, single-line previews and fixed column widths. Wide tables scroll inside a contained region (`overflow-x-auto` with layout containment), so the page itself does not gain horizontal overflow on small screens.

## Responsive behaviour

- At `lg` and above, the sidebar is fixed and can collapse to icon width. The state is stored in `localStorage` under `nifes-sidebar-collapsed`.
- Below `lg`, the sidebar becomes an off-canvas drawer opened from the top bar.
- Member dashboards use a two-column layout on large screens and a single column on mobile.
- Directory surfaces are list-first. Members, forums, units, applications, leadership and attendance render one record per row in a compact table with row action menus. Grid views and profile-card grids were removed.
- The member-facing My Unit and My Forum pages list every active member and use tabs when a member has multiple affiliations.
- Notification cards use compact rows rather than full-size cards, so a long notification history stays scannable.
- Tables retain horizontal scrolling where a card layout is not appropriate. Wide history and delivery tables use `table-fixed`, explicit column widths and `[contain:layout]` so the scroll area is local to the table.

## Image presentation

`src/lib/images/presentation.ts` defines the shared image roles. Avatars and event cards use intentional `cover` crops; logos, full event images, announcement images and document previews use `contain` where the complete composition must remain visible. Portrait frames use a 4:5 aspect ratio with a face-aware `object-position` rather than the top edge. `ProfileImage`, `ProgramImage`, `ProfileCard`, `PageHero` and `AttachmentGallery` accept `fit` and, where relevant, `position` props.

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
