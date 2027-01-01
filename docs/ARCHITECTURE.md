# Architecture and development guide

## Shape

A modular monolith. Next.js App Router pages and server actions call feature services in `src/modules`. Services call Prisma and shared infrastructure. Authorization is a cross-cutting library, not a page concern.

```text
src/app        routes, layouts, server actions, route handlers
src/modules    business services (membership, programs, announcements, attendance, birthdays, dcg, services, files, members, registration, leadership, notifications, audit, system, tags)
src/lib/rbac   permission catalog, designations, actor loading, can()/canReadMember()/canManageMember()
src/lib/storage provider-independent storage interface + Cloudinary adapter
src/lib/auth   Better Auth configuration and server-side actor loader
prisma         schema, migrations, idempotent reference-data seed
```

## Request flow

1. A page, server action or route handler obtains the actor with `getCurrentActor()`.
2. The service receives the actor and the target resource scope.
3. `can()` checks the actor's active assignments for the required permission and a matching scope (SYSTEM, CAMPUS, UNIT, FAMILY, DCG), including gender scope.
4. The service validates ownership/campus constraints again before reading or writing.
5. Sensitive writes call `recordAudit()`.
6. Pages render only data the actor is allowed to see; UI hiding is never the only control.

## Authorization model

- `RoleAssignment` grants a role and permission set in a scope. Assignments may be campus, unit, family, DCG or system scoped, and may carry a gender scope for cords.
- `UserTag` records designations such as `President GK`, `FYB Cord GK`, `Prayer Cord GK` or `Parah Family LC GK`. Tags are display/identification only. `can()` never reads tags. `src/lib/rbac/tag-display.ts` resolves the approved compact label from the tag key plus campus/unit/family scope.
- General campus administration belongs only to President, Vice President, General Secretary and AGS.
- Unit Head and Family LC permissions are resource-scoped. `members:read` and `files:read.private` understand unit/family scopes.
- Cords hold gender-specific permissions (`members:read.brothers`, `members:manage.sisters`, etc.) and a matching `genderScope`. Server checks reject opposite-gender records.
- Super Administrator holds `system:manage` in SYSTEM scope.

See `docs/ROLES_AND_PERMISSIONS.md` for the matrix.

## Data and migrations

Prisma schema and committed SQL migrations are the source of truth. Use `prisma migrate dev` locally and `prisma migrate deploy` in deployment. The seed is idempotent and contains reference data only: campuses, permissions, roles/templates, designations/tags, Main House positions, nine units per campus, five family identities with per-campus groups, and service types.

## Family progression

`FamilyIdentity.level` is the forum level. Campus families are separate rows pointing at the same identity. `FamilyHeadTerm` records the active head. The 500L Family LC also receives the FYB Cord designation; the leadership service reconciles this dual designation instead of creating a second appointment.

## Attendance

`AttendanceSession` belongs to a `ProgramSession` and carries its campus, with an open/closed window. `AttendanceQrToken` stores one static token per session. `AttendanceRecord` has a unique `(sessionId, userId)` constraint, so duplicate check-ins fail at the database. Check-in attempts, corrections and audit records are retained.

## Files

`src/lib/storage` defines the provider interface and validation. `src/lib/storage/cloudinary.provider.ts` is the only place that reads Cloudinary credentials. `src/modules/files/files.service.ts` owns metadata, upload/delete audit and storage usage. Private files are fetched through `/api/files/[fileId]`, never exposed as raw Cloudinary URLs.

## Email and notifications

`src/modules/notifications` owns in-app notifications and email delivery. The Gmail SMTP provider is replaceable. Notification creation does not depend on email success. Email failures are recorded and retried without blocking the business action.

`Notification` stores a `recipientContext` (`MEMBER` or `ADMIN`) plus an optional `recipientScopeType`, `recipientScopeId` and `scopeCampusId`. Member inbox queries use only `MEMBER` records. Admin inbox queries use `ADMIN` records and intersect them with the actor's live assignments: campus assignments see all admin notifications in that campus, while unit, family and DCG assignments see only their exact resource. Historical admin notifications whose scope cannot be proven are `SYSTEM`-scoped and visible only to the Super Administrator. The shared inbox page renders Member/Admin tabs, All/Unread/Read filters, per-record read toggles and a category-scoped mark-all action.

## Birthdays

`src/modules/birthdays/birthday.rules.ts` owns validation, Lagos-time date handling, leap-day observation and dedupe keys. `birthday.service.ts` builds member and administrative views from the shared database, filtered by campus where required. Member views are campus-only and hide members who set `birthdayVisible` to false. Administrative views reuse `canReadMember`, so campus, unit, forum and gender restrictions apply. `birthday-notifications.service.ts` runs from the maintenance cron and creates idempotent self, community and scoped admin notices.

`birthday-celebration.service.ts` owns annual `BirthdayOccurrence` rows, the once-per-device popup claim, publication eligibility (`birthdayVisible` and the separate `birthdayPublic` opt-in), flyer generation/invalidations, exclusion and template versions. `flyer/render.ts` renders a deterministic 1080 × 1350 PNG with Sharp and opentype.js using the official clean monthly artwork and locally bundled fonts, so rendering never depends on host fonts or an AI image service. The reference artwork is used only to calibrate positions in `flyer/templates/<month>.ts`; the clean artwork is the sole background. Variable content is limited to the `DD•MM` date, required profile photograph, full name, `<FAMILY> FAMILY`, and birthday message; the permanent NIFES logo, ribbons, frame and tagline stay untouched. Template selection uses the exact birthday month when configured, otherwise the nearest preceding configured month with calendar wraparound; only an empty registry yields `TEMPLATE_UNAVAILABLE`. The selected template's full configuration is used, the birthday's real day and month remain the rendered values, and the selected template ID, `configVersion` and month are part of the flyer cache identity. Flyers are stored as PNG through `uploadGeneratedFile`; private/member-only access goes through `getBirthdayFlyerAccess`, and the API can convert to JPG for the existing download action. The maintenance cron publishes eligible birthdays, cleans up expired flyers after Cloudinary deletion succeeds, and the public `/birthdays` page also triggers a guarded publication pass. Flyer expiry is the next Nigerian midnight. `birthday-note.service.ts` owns notes, privacy projections, the celebrant-only read model and the sender/recipient/day cap. `birthday-note-cleanup.service.ts` removes expired notes and notifications after their timestamp has passed; inbox and detail queries already exclude them before cleanup. Flyer management is gated by `birthdays:manage` and remains campus-scoped.

## Campus-wide directories

Super Administrator forums and units use `campusOwners()` to resolve each campus from the shared database. The global view filters by each campus ID, so same-name records in GK and Bosso remain distinct. Campus tabs filter to one campus and preserve the selected campus in the URL.

## Authenticated UI

`src/components/dashboard/DashboardShell.tsx` is the single shell for member and admin pages. It owns the sidebar, top bar, mobile drawer, collapse state and profile menu. `ThemeToggle` writes `data-theme` on `<html>` and stores the choice in `localStorage`; an inline script applies it before paint. Theme tokens live in `globals.css` under `.app-theme`. Public pages use the warm light palette; auth pages use the same public palette and also provide dark-theme overrides. See `docs/UI_AND_THEMING.md`.

## Development rules

- TypeScript strict; do not weaken compiler settings.
- Preserve working behaviour unless the System Guide requires a change.
- Keep designations and permissions separate.
- Never duplicate a person to represent multiple designations.
- Do not invent roles, scopes, programs or approval steps.
- Enforce authorization on the server and test negative cases.
- Add a migration for every schema change; never edit an applied migration.
