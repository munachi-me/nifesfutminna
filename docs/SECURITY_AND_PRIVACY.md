# Security and privacy

## Authentication

- Better Auth email-or-username/password only. No social or phone login.
- Registration creates general membership automatically with a case-insensitive username and email. The member portal is gated until the email code is accepted and onboarding is complete; unit and forum memberships remain approval-based.
- Password reset uses a single-use, time-limited email link. It is deliberately separate from email verification.
- Sessions are HTTP-only, SameSite=Lax, Secure in production and host-only.
- Login rate limiting uses a sliding window with progressive delay; the current store is in-memory and should be replaced with a shared store before multi-instance deployment.

## Authorization

- Every administrative action checks the authenticated actor, active status, role assignment, campus scope, resource ownership, gender restriction and the specific permission.
- Authorization lives in services, route handlers and server actions. UI hiding is not a control.
- Tags/designations never grant permissions.
- Super Administrator is system-scoped and separate from campus leadership. It authenticates with `SAU`/`SAP` from the environment and never with a member account.
- Member administrators use their existing Better Auth session plus a signed, HTTP-only admin-context cookie bound to one live role assignment. The assignment is re-read on every admin request; revocation invalidates access immediately.
- Administrator login failures are rate-limited in the database. Credentials and raw login identifiers are not written to logs.
- Negative authorization tests exist for campus isolation, unit/family scoping, gender cords and status gates.

## Privacy

- Current Main House Executive Council members have call and WhatsApp actions on public leadership and campus cards. The phone number is not rendered as visible text or in a hover tooltip; it remains inside the `tel:`/`wa.me` link so the action works. Other phone numbers and all email addresses remain private and require `members:read.contact` in the correct campus scope.
- Birthdays store day and month only. No birth year is collected, stored or displayed. Member-facing birthday lists are limited to the member's own campus and omit anyone who turned off birthday visibility. Administrative birthday views reuse the same campus, unit, forum and gender member-read checks as member records, and the daily notification job only notifies administrators whose assignment can read the celebrant. The celebrant still receives a private birthday greeting when visibility is off.
- Birthday notes are plain text, limited to 500 characters, and expire at the next Nigerian midnight. The Received inbox and note detail are celebrant-only; direct access by another member returns 404. Public notes reveal the author; celebrant-only notes hide the author from Today's Notes but reveal the author to the celebrant; anonymous notes hide the author from everyone. Anonymous sender identity is stored only for rate limiting and abuse handling and is never returned by a projection, notification title/body, URL or audit label. Notes use a database-enforced five-per-sender/recipient/day cap and an optional idempotency key. Expired notes, notifications and flyers are excluded by server-side timestamp checks before cleanup.
- The public `/leadership` page publishes the current Main House executives' name, position(s), email and profile photo. It does not render executive phone numbers as visible text. The campus pages and signed-in directory keep their existing executive-contact behaviour. These surfaces do not expose location, matric number, attendance or other profile data. Executive portraits are served through a leadership-scoped route that stops working when the person no longer holds a current public leadership record.
- Profile photos are public member-facing identifiers. `/api/members/[userId]/photo` serves the current profile photo to visitors and members, including legacy private `PROFILE_PHOTO` records. It still refuses non-profile files, quarantined files and inactive accounts. Other private documents remain behind authenticated `/api/files/[fileId]` access.
- An authenticated browser cannot create a second account through `/register`; the page shows the active session and a sign-out action instead. Signed-in shells poll `/api/session` on focus and at intervals so another tab follows an explicit sign-out.
- Members may see appropriate profile information: name, campus, department, level, family and unit memberships.
- Attendance records are private to the member and authorized administrators.
- GK and Bosso restricted records stay separated.
- Private files are streamed through an authenticated route and access is audited.

## Uploads

- MIME type and size validation, no audio/video, configurable limits, PDFs allowed above 1 MB.
- Cloudinary credentials are server-only.
- Public and private assets are separated; private assets are never exposed as raw provider URLs.

## Secrets and logging

- No secrets in source, client bundles or logs.
- No `NEXT_PUBLIC_` prefix on server credentials.
- `.env.local` is ignored by Git.
- Production and development secrets are separate.
- Redact tokens, passwords, reset links and private URLs from logs.

## Account lifecycle

- Graduates keep their account and history but lose student/member-only privileges.
- Suspension and deactivation are authorized, reasoned and audited.
- Retention periods are not invented; they require owner/legal confirmation.

## Incident response

Contain, alert the Super Administrator and leadership, preserve evidence, identify affected records, notify where required, record a `SystemIncident`, and review controls.
