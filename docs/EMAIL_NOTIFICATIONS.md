# Email and notifications

The application uses the existing NIFES Gmail account for outgoing email, through SMTP and Nodemailer. Resend and SMTP2GO are removed as selected providers.

## Configuration

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
EMAIL_FROM=
```

`SMTP_PASSWORD` must be a Gmail **App Password**, not the normal account password. App Passwords require 2-Step Verification and may be unavailable for some account configurations. If unavailable, do not invent credentials or switch providers without approval; investigate Gmail API OAuth and report the missing account permission.

The NIFES domain's DNS account is not required for the initial Gmail integration. Domain DNS is not a launch blocker.

## Architecture

```text
src/modules/notifications/
  services/
    notification.service.ts
    email.service.ts
  providers/
    gmail-smtp.provider.ts
  templates/
  types/
```

- `notification.service.ts` creates in-app notifications and optionally queues email.
- `email.service.ts` owns delivery, retry and `EmailDeliveryRecord` history. Email failure never rolls back the business action.
- `gmail-smtp.provider.ts` is the only place that reads SMTP credentials.
- In-app notifications work independently of email.

## Behaviour

- Registration creates an unverified account and sends a single-use 6-digit verification code. The member portal stays closed until the code is accepted and onboarding is complete. Members can request a new code from `/verify-email`, subject to resend cooldowns and rate limiting. Password reset remains a link-based flow.
- Notification audiences respect campus, unit, family and permission restrictions. Birthday notices use a per-recipient `dedupeKey`, so repeated cron runs do not duplicate them. Birthday-note notifications are in-app only, link to the celebrant-only note detail, carry the note expiry and are deleted with the note. Anonymous-note notifications never contain the sender name or note content. Community birthday notices omit members who set their birthday to private; the celebrant still receives a private greeting. Administrative birthday notices are limited to recipients with a matching member-read scope and gender permission.
- Delivery failures are recorded with a safe error message; credentials and full message bodies are not logged.
- Gmail sending limits and deliverability limitations apply. High-volume announcements should be batched or deferred.
- Every email uses the shared template system in `src/modules/notifications/templates/`. The layout is table-based, inline-styled and includes an Outlook fallback, a mobile media query, plain-text output, NIFES branding, contact details and official social links.
- Verification emails contain a single-use code and no verification link. Password reset remains link-based.
- Links in emails are normalised to the production domain. Localhost, `127.0.0.1` and `.local` hosts are replaced with `https://nifesfutminna.vercel.app` by `emailUrl()` and `emailAppUrl()`. The official chapter website link in the footer remains `https://nifesfutminna.com.ng`.
- Notification calls-to-action use `emailLandingUrl()`, which strips internal record IDs and sends members to `/dashboard`, `/admin` or `/super-admin`.
- Email HTML is kept below the 100 KB `MAX_EMAIL_HTML_BYTES` guard to avoid Gmail clipping. `tests/unit/email-templates.test.ts` checks the limit, escaping, long names, special characters, missing content, safe links and every notification category.

## Delivery records

`/super-admin/system/email` lists `EmailDeliveryRecord` history. The table uses compact rows, masked recipients, a single-line subject and template preview, status, attempt count, provider detail and created timestamp. Failed and skipped records expose a controlled Retry action. Column widths are fixed and the table scrolls inside its own contained region on narrow screens; it must not widen the page. Message bodies are stored only to support a controlled retry and are never shown in the table.

## Email inventory

| Email | Template | Trigger |
|---|---|---|
| Verification code | `verificationCode` | Registration, unverified sign-in, resend |
| Welcome | `welcome` | Registration |
| Password reset | `passwordReset` | Better Auth password reset |
| Membership decision | `notification` / `membershipDecision` | Unit and forum application decisions |
| Appointment | `notification` | Unit Head, Family Head, FYB Cord and announcement executive changes |
| Program reminder | `notification` | Scheduled program reminder job |
| Birthday | `notification` | Daily maintenance cron: private greeting, community notice and scoped admin notice |
| Announcement | `notification` | Published announcement audience |
| Service request update | `notification` | Service request status change |
| Account deletion | `notification` | Deletion request review and rejection |
| Security notice | `notification` / `security` | Account security events |
| Administrative notice | `notification` | Account, system and maintenance updates |

All of these render through the same `renderEmailLayout()` shell. Subjects and headings are purpose-specific; bodies are escaped and stripped of HTML before they enter email output.

## Tests

`tests/unit/notifications.test.ts` covers missing configuration and the Gmail host/port defaults. Delivery failure handling is exercised through the provider/service boundary without exposing credentials.
