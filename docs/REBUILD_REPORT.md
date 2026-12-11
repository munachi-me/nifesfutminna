# Authenticated Experience Rebuild — Final Report

Date: 2026-12-11 · Branch: `arena/e1a076c4-nifesfutminna` (base `3e270a9`)

## 1. Scope delivered by phase

| Phase | Outcome |
| --- | --- |
| Audit | Full inventory of ~14,300 lines of post-auth pages, 3,255 lines of components, navigation, RBAC, filters, theming, auth surface. Verified every route's login gate, redirect and data dependencies against a live local database. |
| Design architecture | Existing NIFES design system (palette, `@theme` tokens, `app-panel`/`app-table`/`app-list-row`, KpiCard) treated as the fixed foundation. Rebuild applied at shell, page-composition and component level only. |
| Shells | `DashboardShell` rebuilt for all three workspaces (see §2). |
| Pages | Directory default, FilterBar gaps, member-detail campus card (see §3). Dashboards and management tables were already on the shared one-line/panel system; audit confirmed no page renders outside the shell. |
| Identity fix | Safe in-place campus transfer + case-insensitive email uniqueness + duplicate audit script + 8 regression tests (see §5). |
| Auth | Cardless, permanently light auth surface (see §4). |
| Functional verification | Live dev-server smoke of member + admin portals, auth pages, breadcrumbs, filter bars, transfer dialog; typecheck, lint, full test suite, production build (see §6). |
| Final audit | This report. |

## 2. Application shell (all three portals)

Rebuilt `src/components/dashboard/DashboardShell.tsx` (single shared shell, three distinct workspaces):

- **Header**: collapse/expand sidebar toggle, **breadcrumb trail** (`workspace › scope › nav group › page`, middle crumbs hidden on small screens), **global member search** (admin → workspace member list incl. campus-scoped routes, member → directory), theme toggle, notification bell with unread badge, **account menu moved into the header** (avatar, identity block, profile/settings or system tools, log out; closes on route change and Escape).
- **Sidebar**: brand + workspace kicker, workspace switcher (Member ⇄ admin assignments), grouped nav with refined active states, context footer. Focus trap, Escape handling and body-scroll lock for the mobile drawer are preserved.
- Workspace separation untouched: Member portal (`/dashboard`, warm theme), Administration (`/admin`, navy), Super Administrator (`/super-admin` + campus-scoped mirrors) keep separate nav trees, permission-driven badges and redirect boundaries. No admin assignment converts a member portal.

Verified in HTML on the dev server for member and admin sessions: `app-sidebar`, `aria-label="Breadcrumb"`, `aria-label="Account menu"` present on every checked route (20 routes, all 200, no unexpected redirects).

## 3. Pages changed in this sweep

- **Member directory** (`/directory`): now defaults to **one-line rows** (`app-table`); the card grid is an explicit `?view=grid` choice. Toggle, chips, pagination preserved.
- **Admin announcements**: FilterBar — search title/body, status filter (Published/Draft/Archived), result count, active chips with campus context preserved.
- **Admin audit**: FilterBar — free-text search (action, entity, actor, reason), distinct-action select, result count, chips.
- **Admin birthdays**: page-level FilterBar (name search across today/week/sharing lists) replacing the ad-hoc inline form; result counts added. Summary KPI panels untouched.
- **Admin member detail**: new **Campus card** with a *Transfer campus* dialog (see §5).
- All other authenticated routes were smoke-checked (200 + shell + breadcrumbs) and already render through the shared panel/table/list-row system.

## 4. Auth surface (permanently light, cardless, viewport-fixed)

- `AuthShell` form container: **no card class, no border, no shadow, no card background** — the form sits directly on the light `#f3efe6` panel.
- Dark-theme auth overrides removed; `.auth-page`/`.auth-form-panel` pin `color-scheme: light` so controls never render dark, even under a dark app theme.
- Scroll model unchanged and enforced by `tests/unit/auth-surface.test.ts` (3/3 green): `fixed inset-0`, `h-[100dvh]`, internal `auth-form-scroll`, body never scrolls (long registration forms and mobile keyboards covered).
- Typography, buttons, spacing and imagery unchanged; login/register/forgot/reset all verified 200 with `auth-form` present and zero `auth-card` occurrences.

## 5. Duplicate-member bug: root cause, fix, checks

**Root cause (code audit, this branch):** no code path in the current codebase changes `User.campusId` after registration, and **no campus-change feature existed** — campus was effectively write-once. The plausible sources of duplicates are (a) users re-registering to "move" campuses, because no safe transfer existed, and (b) the **case-sensitive** `User.email` unique index: registration lowercased input but looked existing accounts up with exact-match queries, so a legacy mixed-case row did not block a differently-cased re-registration. Legacy two-database-era rows (documented in CHANGELOG) are a third possible source.

**Fix:**
1. **`transferMemberCampus`** (`src/modules/members/campus-transfer.service.ts`): updates `campusId` **on the same immutable identity row** inside a transaction (user row + member role assignment + profile history + audit). Never inserts, copies or merges a member. GK and BOSSO remain distinct; campus is never part of the identity key. Repeated transfers are idempotent; concurrent transfers converge on one row (last write wins). Exposed as `transferMemberCampusAction` with a Campus transfer dialog on the admin member detail page (permission-checked with the same `members:manage` rules as other member management).
2. **Case-insensitive identity**: `findAccountByEmail()` (insensitive, trimmed) now backs both the sign-up uniqueness guard and sign-in campus routing.
3. **`scripts/audit-duplicates.ts`**: report-only duplicate audit — case-variant emails, shared matric numbers, shared phones, same-name/campus/level heuristics. **No automatic merging or deletion**; prints review guidance; `--strict` for CI-style gating.

**Regression tests** (`tests/integration/member-identity.test.ts`, 8/8 green): GK→BOSSO transfer keeps one row with the same id; repeated transfers idempotent; unit/family/role relationships preserved and role scope follows the member; invalid campus/unauthorized actor rejected; three concurrent transfers leave exactly one identity row; audit + profile history recorded; case-insensitive sign-up guard; unknown/blank lookups return null.

**DB integrity checks (local database):** 30/30 migrations applied, seed green, connectivity probe green, duplicate audit reports **0 findings** across all local members. The production database is unreachable from this sandbox — run `npx dotenv -e .env.local -- npx tsx scripts/audit-duplicates.ts` against production to complete the live duplicate audit.

## 6. Test and build results

| Gate | Result |
| --- | --- |
| `npm run typecheck` | ✅ clean |
| `npm run lint` | ✅ 0 errors, 0 warnings |
| `npx dotenv -e .env.local -- npx vitest run` | ✅ **410 passed / 2 failed** (81 files, 150 s). Both failures are the pre-existing `member-photo` tests needing `api.cloudinary.com` — network-blocked in this sandbox, identical to baseline (402/404 → 410/412, +8 new tests, zero regressions). |
| `next build` | ✅ production build succeeds (Google Fonts fetched via offline mock in sandbox only; normal builds unchanged) |
| Live smoke (dev server) | ✅ auth pages light+cardless; member portal: dashboard, directory (list default), announcements, notifications, birthdays; admin portal: dashboard, members, announcements, audit, birthdays, member detail with transfer dialog; permission redirects behave (`/admin/system` → `/admin` for ordinary admins) |

**E2E specs** were updated for the new defaults (list-first directory, header account menu selectors unchanged) but **could not be executed here** — Playwright browsers cannot be downloaded in this sandbox. They should be run in CI before merge.

## 7. Components created / replaced

- **Replaced**: `DashboardShell` (header/sidebar/account menu/breadcrumbs), `AuthShell` card container (borderless form).
- **Created**: `campus-transfer.service.ts`, `findAccountByEmail`, `scripts/audit-duplicates.ts`, `scripts/demo-seed.ts`, `scripts/check-pages.mjs`, `scripts/local-db-setup.mjs`, `scripts/patch-wasm-loader.mjs`, `scripts/google-fonts-mock.js`, `tests/integration/member-identity.test.ts`.
- **Extended**: FilterBar usage on announcements/audit/birthdays; member-detail Campus card; local-DB tooling (`embedded-postgres`, `@prisma/adapter-pg`, `pg`, `dotenv-cli`).

## 8. Honest outstanding issues

1. **FilterBar gaps remain** on: admin `prayer-requests`, admin `services`, member `dashboard/announcements`, member `birthdays`, member `notifications`. Each needs its query plumbing added the same way as announcements/audit/birthdays.
2. **E2E suite not run** in this environment (browser download blocked). Unit + integration + build + HTML smoke only.
3. **Super-admin portal** verified structurally (same shell, compiled routes, permission redirects) but not driven through a full SAU session in a browser here.
4. **Production duplicate audit not executed** (live DB unreachable) — script ready; run it against production and review findings manually.
5. **Campus transfer dialog** verified by typecheck, integration tests and rendered HTML; the server-action POST itself was not driven by browser automation here.
6. **Visual QA is HTML-level**: no screenshot/browser automation was available, so pixel-level review (spacing rhythm across breakpoints) should follow in CI with the e2e run.
7. **Google Fonts mock** exists only for sandboxed builds; it must not be set in CI/production (real fonts are fetched otherwise).
8. Baseline environmental failures remain: Cloudinary-dependent photo tests (2).
