# Decisions register

## Confirmed and implemented

- One platform, **one PostgreSQL database shared by GK and Bosso**, one member identity and one login. Campus is a record attribute, not a separate database or account. This supersedes the earlier two-isolated-databases decision. DCG remains GK-only.
- Programs may be shared across both campuses with one session per campus. Attendance is bound to the session a member checks into, not to the member's home campus.
- No central, sub-zonal or zonal structures.
- Better Auth email/password with automatic general membership. Accounts are created with a case-insensitive username and remain gated until the email code is accepted and onboarding is complete. Password reset remains link-based.
- Designations/tags are identification only; permissions come from scoped role assignments.
- General campus administration only for President, Vice President, General Secretary and AGS.
- Unit Head and Family LC access is resource-scoped; other executives get no administrative access except an announcement-only role explicitly appointed by that Unit Head or Family LC.
- The public `/leadership` page reads live campus council records and publishes current executives' name, approved tag, portrait and call/WhatsApp/email actions. Campus council sections reuse the same cards.
- Public leadership cards do not render phone numbers as visible text or tooltips. The number stays inside the call/WhatsApp link so the action works. Email uses a `mailto:` action. Other contact details stay private.
- Profile photos are public member-facing identifiers and are served through the public member-photo route. Other private documents remain authenticated.
- Brothers Cord and Sister & Welfare Cord access is gender-restricted and enforced server-side.
- FYB Cord is the 500L Family LC, a dual designation on one person.
- Sister & Welfare Cord is one person with one combined `SISTER_WELFARE_CORD` designation. The approved tag catalogue is flat and campus-scoped; `Campus Exco`, `Level Cord`, `Sisters Cord` and `Welfare Cord` are retired.
- Static QR per attendance session; no rotation.
- Authentication pages use the public warm palette and a fixed split composition. The page does not scroll; only the form column scrolls. This keeps the image panel and title visible while long forms and the on-screen keyboard are in use.
- `DATABASE_URL_POOLED` is the normal runtime database connection. `DATABASE_URL` is the direct connection for Prisma migrations, seeds and `pg_dump`.
- Cloudinary storage; Gmail SMTP; no Resend or Google Drive.
- Cardinal Programs are reference data, not an enum.
- PDFs may exceed 1 MB; limits are configurable.

## Open decisions requiring the project owner

1. Final per-type upload limits (`MAX_IMAGE_MB=5`, `MAX_PDF_MB=25`, `MAX_DOC_MB=15` are defaults).
2. Who advances forum levels each session, and when.
3. Retention periods for attendance, audit and service records.
4. Whether device binding or other attendance anti-sharing controls are required beyond the current event-bound token, active window, duplicate prevention and attempt logging.
5. Whether DCG administration should be part of the first public release.
6. Final brand colours and typography beyond the supplied logo assets.
7. Production domain/DNS access and the exact public/app host split.
8. Any future student verification process. None is implemented today.

## Incident note

Credentials have been shared in plaintext during development. Rotate the database URL, Better Auth secret, Cloudinary keys and any email credential. Never send secrets in chat.
