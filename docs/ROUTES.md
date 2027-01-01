# Route reference

This file is the canonical URL reference for the NIFES FUTMinna application. New pages, links, redirects, notification destinations and QR destinations must follow it.

## Naming rules

1. URL paths are lowercase. Dynamic campus segments are always `gk` or `bosso`.
2. Collections use plural nouns: `/campuses`, `/members`, `/families`, `/units`, `/programs`, `/announcements`, `/services`, `/prayer-requests`.
3. A single record uses the collection plus an `[id]` segment: `/admin/members/[userId]`, `/admin/campuses/[campusKey]/services/[requestId]`.
4. Campus-specific resources use one structure everywhere:
   - Public: `/campuses/[campusKey]`
   - Ordinary administration: `/admin/campuses/[campusKey]/[section]`
   - Super Administration: `/super-admin/campuses/[campusKey]/[section]`
5. The singular `/campus/...` structure is legacy only. It redirects to the canonical plural or admin path.
6. Portal prefixes are separate and must not be merged:
   - Public: `/`, `/campuses`, `/programs`, `/announcements`, `/services`, `/fellowship`, `/leadership`, `/prayer-request`
   - Member: `/dashboard`, `/directory`, `/families`, `/units`, `/dcg`, `/dashboard/birthdays`, `/attendance`, `/notifications`, `/settings`, `/profile`
   - Ordinary administration: `/admin`
   - Super Administration: `/super-admin`
7. Route names describe the resource or workflow. Do not add abbreviations or alternate spellings for an existing concept.

## Campus route matrix

| Resource | Public | Ordinary admin | Super Admin |
|---|---|---|---|
| Campus overview | `/campuses/gk` | `/admin/campuses/gk` | `/super-admin/campuses/gk` |
| Members | `/campuses/gk` (public profile summary) | `/admin/campuses/gk/members` | `/super-admin/campuses/gk/members` |
| Birthdays | `/birthdays` | `/admin/birthdays` | `/super-admin/birthdays` |
| Member record | — | `/admin/campuses/gk/members/[userId]` | `/super-admin/campuses/gk/members/[userId]` |
| Forums / families | `/campuses/gk` (public council) | `/admin/campuses/gk/families` | `/super-admin/campuses/gk/families` |
| Forum record | — | `/admin/campuses/gk/families/[familyId]` | `/super-admin/campuses/gk/families/[familyId]` |
| Units | `/campuses/gk` (public unit list) | `/admin/campuses/gk/units` | `/super-admin/campuses/gk/units` |
| Unit record | — | `/admin/campuses/gk/units/[unitId]` | `/super-admin/campuses/gk/units/[unitId]` |
| Programs | `/programs` and `/campuses/gk` | `/admin/campuses/gk/programs` | `/super-admin/campuses/gk/programs` |
| Program record | `/programs/[programId]` | `/admin/campuses/gk/programs/[programId]` | `/super-admin/campuses/gk/programs/[programId]` |
| Announcements | `/announcements` | `/admin/campuses/gk/announcements` | `/super-admin/campuses/gk/announcements` |
| Attendance | — | `/admin/campuses/gk/attendance` | `/super-admin/campuses/gk/attendance` |
| Attendance session | — | `/admin/campuses/gk/attendance/[sessionId]` | `/super-admin/campuses/gk/attendance/[sessionId]` |
| Attendance follow-up | — | `/admin/campuses/gk/attendance/follow-up` | `/super-admin/campuses/gk/attendance/follow-up` |
| Applications | — | `/admin/campuses/gk/applications` | `/super-admin/campuses/gk/applications` |
| Leadership | `/leadership` | `/admin/campuses/gk/leadership` | `/super-admin/campuses/gk/leadership` |
| DCG (GK only) | `/fellowship/dcg` | `/admin/campuses/gk/dcg` | `/super-admin/campuses/gk/dcg` |
| DCG cell | — | `/admin/campuses/gk/dcg/[groupId]` | `/super-admin/campuses/gk/dcg` |
| DCG content | — | `/admin/campuses/gk/dcg/content` | — |
| Service requests | `/services` (public intake) | `/admin/campuses/gk/services` | `/super-admin/campuses/gk/services` |
| Service request record | `/services/request` | `/admin/campuses/gk/services/[requestId]` | `/super-admin/campuses/gk/services/[requestId]` |
| Prayer requests | `/prayer-request` (public intake) | `/admin/campuses/gk/prayer-requests` | `/super-admin/campuses/gk/prayer-requests` |
| Prayer request record | — | `/admin/campuses/gk/prayer-requests/[requestId]` | `/super-admin/campuses/gk/prayer-requests/[requestId]` |
| Reports | — | `/admin/campuses/gk/reports` | `/super-admin/campuses/gk/reports` |
| Settings | — | `/admin/campuses/gk/settings` | `/super-admin/campuses/gk/settings` |
| Training records | — | `/admin/campuses/gk/training` | `/super-admin/campuses/gk/training` |
| Audit log | — | `/admin/campuses/gk/audit` | `/super-admin/campuses/gk/audit` |
| Notifications | — | `/admin/campuses/gk/notifications` | — |
| Forum promotion | — | `/admin/campuses/gk/forum-promotion` | `/super-admin/campuses/gk/forum-promotion` |

`/admin/campuses/[campusKey]/[...rest]` maps these campus sections to the same page components used by the global admin routes. Do not create a second services, prayer-request or attendance page under the campus path.

## Global administrative routes

- `/admin` — scoped overview.
- `/admin/members`, `/admin/members/[userId]`
- `/birthdays` — public birthday celebrations for members who opted in, with upcoming birthdays and a 45-day window.
- `/birthdays/[occurrenceId]` — public celebration page for one published flyer, with share/download actions.
- `/dashboard/birthdays` — member birthday list, today, this week, same-birthday and monthly sections. Today's cards expose a Write a note action; upcoming cards do not.
- `/dashboard/birthday-notes` — private Received inbox and the Today's Notes view.
- `/dashboard/birthday-notes/[noteId]` — celebrant-only note detail. Returns 404 for another member or an expired note.
- `/admin/birthdays` — scoped birthday list and flyer management (generate, regenerate, publish/hide, exclude).
- `/admin/birthdays/template` — publish a new flyer template version; mirrors at `/super-admin/birthdays/template`.
- `/admin/families`, `/admin/families/[familyId]` — family/forum records.
- `/admin/forum-promotion` — the forum promotion workflow. This is a workflow, not a family collection.
- `/admin/units`, `/admin/units/[unitId]`
- `/admin/programs`, `/admin/programs/[programId]`
- `/admin/announcements`
- `/admin/attendance`, `/admin/attendance/[sessionId]`, `/admin/attendance/follow-up`
- `/admin/applications`
- `/admin/leadership`
- `/admin/dcg`, `/admin/dcg/[groupId]`, `/admin/dcg/content`
- `/admin/services`, `/admin/services/[requestId]`
- `/admin/prayer-requests`, `/admin/prayer-requests/[requestId]`
- `/admin/reports`, `/admin/audit`, `/admin/settings`, `/admin/training`
- `/admin/notifications`
- `/admin/account-deletion-requests`
- `/admin/login`

Super Administrator global routes mirror these under `/super-admin`, plus `/super-admin/system/*` for system maintenance, email, files, roles, access review, alerts, cleanup, data cleanup and notification history. `/admin/system/*` is legacy and redirects to `/admin`; ordinary administrators must not receive system tools.

## Public and member routes

- Public: `/`, `/about`, `/campuses`, `/campuses/[campusKey]`, `/programs`, `/programs/[programId]`, `/announcements`, `/announcements/[announcementId]`, `/services`, `/services/request`, `/prayer-request`, `/fellowship`, `/fellowship/units`, `/fellowship/families`, `/fellowship/dcg`, `/leadership`, `/gallery`, `/contact`, `/privacy`, `/terms`, `/login`, `/register`, `/verify-email`, `/onboarding`, `/forgot-password`, `/reset-password`, `/certificates/[code]`.
- Member: `/dashboard`, `/dashboard/birthday-notes`, `/dashboard/birthday-notes/[noteId]`, `/dashboard/programs`, `/dashboard/programs/[programId]`, `/dashboard/announcements`, `/dashboard/announcements/[announcementId]`, `/dashboard/certificates`, `/dashboard/memberships`, `/directory`, `/directory/[userId]`, `/families`, `/units`, `/dcg`, `/dcg/[groupId]`, `/dcg/find`, `/dcg/manage`, `/dcg/attendance/[sessionId]`, `/dashboard/birthdays`, `/attendance`, `/attendance/check-in`, `/notifications`, `/settings`, `/settings/security`, `/profile`.

## Legacy redirects

| Legacy path | Canonical destination | Notes |
|---|---|---|
| `/campus/[campusKey]` | `/campuses/[campusKey]` | Public campus alias; campus key lowercased. |
| `/campus/[campusKey]/services` | `/admin/campuses/[campusKey]/services` | Preserves `?updated=1` and other query parameters. |
| `/campus/[campusKey]/services/[requestId]` | `/admin/campuses/[campusKey]/services/[requestId]` | Preserves the request id and query string. |
| `/admin/campus/[campusKey]/*` | `/admin/campuses/[campusKey]/*` | Ordinary campus workspace. |
| `/super-admin/campus/[campusKey]/*` | `/super-admin/campuses/[campusKey]/*` | Super Administrator campus workspace. |
| `/admin/forums` | `/admin/forum-promotion` | Former promotion route. |
| `/admin/campuses/[campusKey]/forums` | `/admin/campuses/[campusKey]/forum-promotion` | Former campus promotion route. |
| `/super-admin/forums` | `/super-admin/forum-promotion` | Former Super Administrator promotion route. |
| `/super-admin/campuses/[campusKey]/forums` | `/super-admin/campuses/[campusKey]/forum-promotion` | Former campus promotion route. |
| `/admin/cohorts` | `/admin/forum-promotion` | Former promotion alias. |
| `/admin/super-login` | `/super-admin/login` | Legacy Super Administrator login alias. |
| `/admin/system` and `/admin/system/*` | `/admin` | Ordinary administrators do not own system tools. |
| `/admin/deleted-accounts` | `/admin` | Anonymised accounts are Super Administrator-only. |
| `/prayer` | `/prayer-request` | Public prayer intake alias. |
| `/about/vision-mission`, `/about/core-values`, `/about/beliefs`, `/about/philosophy`, `/about/history` | `/about` | Existing content aliases. |

Legacy redirects are permanent (`308`) and preserve query parameters. Middleware also lowercases campus identifiers in `/campuses/*`, `/admin/campuses/*` and `/super-admin/campuses/*` before route resolution.

## Persisted links and QR codes

- QR check-in destinations are event-bound API routes (`/api/attendance/check-in`) and do not depend on campus URL casing.
- Notification `link` values stored in PostgreSQL use the global admin route (for example `/admin/prayer-requests/[requestId]`). The recipient's live assignment still enforces campus scope.
- Server actions use `workspaceBase` to keep a campus administrator inside `/admin/campuses/[campusKey]`. Do not hardcode a singular campus path in a redirect.
- Email templates and notification destinations must use the route builders in `src/lib/routes.ts` when a campus path is required.

## New route checklist

1. Choose the correct portal prefix.
2. Use a plural collection and a singular record segment.
3. Use `/campuses/[campusKey]` for any campus-specific resource.
4. Add the route to this file.
5. Add a permanent redirect if an old path already exists.
6. Update navigation, actions, tests and persisted-link producers.
7. Run `npm run typecheck`, `npm run lint`, `npm test` and the relevant Playwright specs.
