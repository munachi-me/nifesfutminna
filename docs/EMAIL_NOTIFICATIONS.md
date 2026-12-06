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

- Registration sends a single-use 6-digit email verification code. The code expires after 10 minutes and is stored hashed by Better Auth. The member dashboard stays closed until verification succeeds. Password reset remains a link-based flow.
- Notification audiences respect campus, unit, family and permission restrictions.
- Delivery failures are recorded with a safe error message; credentials and full message bodies are not logged.
- Gmail sending limits and deliverability limitations apply. High-volume announcements should be batched or deferred.
- Templates share the inline-styled layout in `src/modules/notifications/templates/layout.ts`. Verification, welcome and password-reset copy includes guidance to check the spam or promotions folder.
- Email HTML is kept below the 100 KB `MAX_EMAIL_HTML_BYTES` guard to avoid Gmail clipping. `tests/unit/email-templates.test.ts` checks the limit.

## Tests

`tests/unit/notifications.test.ts` covers missing configuration and the Gmail host/port defaults. Delivery failure handling is exercised through the provider/service boundary without exposing credentials.
