# Testing

## Commands

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e   # requires a running app
npm run audit:positions  # read-only executive conflict audit
npm run db:audit-global-duplicates  # read-only duplicate audit for global event records
npm run build
```

## Unit coverage

| Area | File |
|---|---|
| Campus isolation, unit/family scope, gender cords, status gates, tag-vs-permission, dual designations | `tests/unit/rbac.test.ts` |
| Private file access and quarantine | `tests/unit/file-access.test.ts` |
| Static QR window, duplicate check-in, correction audit | `tests/unit/attendance.test.ts` |
| Announcement audiences, publishing authority and scoped deletion | `tests/unit/announcements.test.ts` |
| Upload MIME/size validation, PDF allowance, audio/video rejection | `tests/unit/storage.test.ts` |
| Membership rules (multiple units, forum family, no self reassignment) | `tests/unit/membership-rules.test.ts` |
| Forum preview-token stability and integrity | `tests/unit/forum-transfer-token.test.ts` |
| Forum transaction rollback on designation or audit failure | `tests/integration/forum-transfer-designation-rollback.test.ts`, `tests/integration/forum-transfer-audit-rollback.test.ts` |
| Forum transfer concurrency, stale previews and FYB dual designation | `tests/integration/forum-transfer-integrity.test.ts` |
| Bulk unit/forum application decisions, partial failures and campus qualification | `tests/integration/bulk-application-decisions.test.ts` |
| Audit/email/alert idempotency and storage snapshot dedupe | `tests/integration/global-record-idempotency.test.ts`, `tests/unit/storage-usage-dedupe.test.ts` |
| Gmail SMTP configuration defaults | `tests/unit/notifications.test.ts` |
| Rate limiting | `tests/unit/rate-limit.test.ts` |
| Super Administrator credentials, signed sessions and admin-context tokens | `tests/unit/admin-authentication.test.ts` |
| Administrative assignment authority, self-assignment denial and FYB labels | `tests/unit/admin-authorization.test.ts` |
| Approved tags and leadership classifications for Unit Cords, Unit Excos, Family LCs, Family Excos and FYB Cord | `tests/unit/member-positions.test.ts`, `tests/unit/tag-system.test.ts` |
| Position-based search, classification filters and campus-scoped/all-campus discovery | `tests/integration/leadership-search.test.ts` |
| Executive combination policy: Main House exclusivity, Main House/Unit conflict, Unit and Forum limits | `tests/unit/position-policy.test.ts` |
| Executive assignment ledger: campus, unit, forum, Assistant Cord, gender rules, ended history and concurrent Assistant Cord writes | `tests/integration/position-hierarchy.test.ts` |
| Rich-text allow-list, XSS removal, legacy rendering, plain-text conversion | `tests/unit/rich-text.test.ts` |
| CSV/XLSX/PDF rendering, quoting and spreadsheet formula injection | `tests/unit/exports.test.ts` |
| Report export authorization and system-only datasets | `tests/unit/report-permissions.test.ts` |
| Account-deletion asset selection and organisational file retention | `tests/unit/asset-cleanup.test.ts` |
| Bulk cleanup filters, data-set list, confirmation, reason and authorization guards | `tests/unit/bulk-cleanup.test.ts` |
| Verification code email content, styled HTML, spam guidance, reset link and 100 KB size guard | `tests/unit/email-templates.test.ts` |
| Four-field registration, required profile-photo onboarding and the `/complete-profile` redirect | browser coverage in `tests/e2e/onboarding.spec.ts` |
| Username policy, normalization and case-insensitive duplicate rejection | `tests/unit/username.test.ts`, `tests/integration/username-auth.test.ts` |
| Workspace-specific notification destinations | `tests/unit/notification-destination.test.ts` |
| Shared image fit and focal-point presets | `tests/unit/image-presentation.test.ts` |
| Single database guard (no campus Prisma clients or campus connection URLs) | `tests/unit/single-database.test.ts` |
| Unified program sessions and cross-campus attendance | `tests/integration/unified-programs.test.ts` |

## Integration verification

Run the PostgreSQL-backed tests with the local environment loaded:

```bash
npx dotenv -e .env.local -- npx vitest run tests/integration
```

Birthday coverage lives in `tests/unit/birthday-rules.test.ts`, `tests/unit/birthday-flyer.test.ts`, `tests/unit/flyer-template-selection.test.ts`, `tests/unit/birthday-flyer-retention.test.ts`, `tests/unit/calendar-expiry.test.ts`, `tests/unit/birthday-note-rules.test.ts`, `tests/integration/birthday-system.test.ts`, `tests/integration/birthday-celebration.test.ts`, `tests/integration/birthday-notes.test.ts` and `tests/e2e/birthday-notes.spec.ts`. The integration suites check campus isolation, hidden birthdays, unit and gender scope, profile capture/validation, idempotent self/community/admin notifications, public opt-in filtering, storage-failure handling, February fallback generation, flyer access (public/self/admin/cross-campus), active generation-claim protection, popup claim-once behaviour and publication scope. The flyer unit suite renders real Sharp PNGs and JPEGs at 1080 × 1350 with a required photo, verifies exact-month selection, nearest-previous fallback and calendar wraparound, checks tagline pixel preservation, confirms no chroma green remains, exercises fallback date and geometry placement, long-name wrapping and long-message truncation, and validates cache invalidation by selected template plus download filenames. Component source tests cover the responsive banner without a fixed 16:9 frame, member photo, flyer preview, loading/error/unavailable states and PNG/JPG download actions. Note tests cover public/hidden-name/anonymous projections, celebrant-only reads, cross-campus notes, duplicate prevention, the five-per-day cap, next-midnight hiding and physical cleanup. The E2E suite sends an anonymous note, reads it as the celebrant, and measures the banner at 320, 768 and 1280 px for width and document overflow.

All integration suites now run against the single application database. `tests/unit/single-database.test.ts` fails if a campus-specific Prisma client or campus connection variable is reintroduced.

The account deletion suite covers request, duplicate prevention, withdrawal, unauthorized review, self-review denial, rejection, approval, anonymisation and audit preservation. The membership flow is also exercised against PostgreSQL: automatic general membership, automatic forum family application, unit application and Unit Head approval, family application and Family LC approval, cross-campus decision denial, and gender-cord denial. Test records are removed afterwards.

The administrative assignment suite covers assigning a Unit Head position to an existing member account, tag and role creation, the position list, revocation that keeps the member but ends the role, membership head role and tag, self-assignment denial, General Secretary denial, cross-campus denial, environment Super Administrator audit labels, and rejection of `SUPER_ADMIN` as a member role.

The Super Administrator write suite proves that audited actions and operational records created by the environment identity use `actorId: null`, `actorType: SYSTEM` and `actorLabel: super_admin` instead of violating `User` foreign keys.

`tests/e2e/member-portal-corrections.spec.ts` covers active-session registration blocking, My DCG discovery redirect, member navigation order, cross-tab sign-out, public profile photos and phone-free public leadership cards. `tests/e2e/workspace-refinement.spec.ts` also covers the list-default directory, member-detail active navigation, avatar-only header identity, sidebar member identity, visible Apply filters button, unboxed Grid/List switcher, attendance KPI dashboard and the DCG loading/empty transition. `tests/e2e/public-image-refinements.spec.ts` checks the local WebP assets and their use on public pages. `tests/e2e/email-delivery-table.spec.ts` proves the email table scrolls inside its container without page overflow. `tests/e2e/admin-auth.spec.ts` also checks that each notification inbox is protected by its own workspace login. `tests/unit/image-optimization.test.ts` checks Sharp resizing, WebP output and PDF pass-through. `tests/integration/dcg-workflow.test.ts` includes the one-active-cell rule and transfer flow. The bulk cleanup suite previews filters, proves GK cleanup leaves Bosso announcements untouched, removes a DCG group with its linked programs and announcements, clears sessions, audit logs, notifications, sent-email records and users, and verifies that storage cleanup is queued through `AssetDeletionJob` rows.

The announcement delegation suite appoints a Unit announcement executive, proves they can delete only their own unit's announcement, revokes the appointment, proves removal from the unit ends the derived access, and covers the equivalent Family appointment.

The email verification suite proves registration creates an unverified account, blocks sign-in until the code is accepted, then allows sign-in after verification. It also generates a Better Auth email OTP, proves a valid code marks the account verified, proves a wrong code leaves `emailVerified` false, and proves a used code cannot be replayed. The username suite proves case-insensitive sign-in and duplicate username rejection, including case variants. `tests/e2e/onboarding.spec.ts` proves the four-field registration form, the verification screen, the unverified portal block, and the verified-but-incomplete onboarding path.

The program-reminder suite proves reminder-window classification, ICS escaping, and idempotent dispatch through the database unique key. The training-certificate suite proves certificate-code generation, PDF creation, owner/administrator download rules and verifiable completion records.

The member-photo suite proves profile photos are publicly retrievable, legacy private profile photos are still served through the public route, public files redirect to their delivery URL, and non-profile files are refused. The bulk cleanup suite also proves that selecting one audit entry deletes only that entry and leaves the others intact.

## Browser and responsive coverage

`tests/e2e/theme.spec.ts` verifies theme toggling, persistence across reloads and navigation, keyboard activation, public-site isolation, the mobile navigation drawer and the desktop sidebar collapse. `tests/e2e/public-site.spec.ts` also checks the public routes, campus-separated `/leadership` page and mobile navigation. The theme test uses the environment Super Administrator and skips when `SAU`/`SAP` are not configured. Run it with the local environment loaded:

```bash
npx dotenv -e .env.local -- npx playwright test tests/e2e/theme.spec.ts
```

Playwright sets `E2E_DISABLE_RATE_LIMIT=1` for its web server because the serial journeys sign in repeatedly from one IP. The bypass is scoped to E2E runs and must never be set in production.

## Negative tests

Every access rule has a negative case: cross-campus reads, unit head on another unit, forum head on another family, cord on the opposite gender, tag without role, financial secretary attempting management, graduated/suspended actors, and unauthenticated access.

## Gaps

- Playwright journeys need a live deployment and seeded accounts.
- Email delivery failure/retry is covered at the provider boundary, not with a real Gmail send in CI.
- Cloudinary upload is validated by unit tests; a live upload should be checked once credentials are configured.
- Report rendering and authorization are covered in unit tests; the database query smoke check is manual with `generateExport` against the configured PostgreSQL database.
- Gmail delivery retries are bounded and recorded in `EmailDeliveryRecord`; a real Gmail App Password is required for end-to-end delivery.
- The verification-code integration test exercises the Better Auth OTP store and verification endpoint without a live Gmail send. A real registration-to-verification journey still needs SMTP credentials.
