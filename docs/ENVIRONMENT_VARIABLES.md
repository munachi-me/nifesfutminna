# Environment Variables
Placeholders live in `.env.example`. Never commit real secrets.

| Variable | Purpose |
|---|---|
| NEXT_PUBLIC_APP_NAME / NEXT_PUBLIC_APP_URL | App identity/URL |
| NEXT_PUBLIC_PUBLIC_URL / PRIMARY_DOMAIN | Public host for host-aware routing |
| BETTER_AUTH_URL / BETTER_AUTH_SECRET | Better Auth base URL and secret (long random) |
| DATABASE_URL / DIRECT_URL | PostgreSQL (Prisma Postgres initially) |
| GOOGLE_DRIVE_CLIENT_EMAIL / GOOGLE_DRIVE_PRIVATE_KEY / GOOGLE_DRIVE_FOLDER_ID | Drive service-account upload/read |
| RESEND_API_KEY / EMAIL_FROM | Transactional email |
| SENTRY_DSN | Error monitoring |
| CRON_SECRET | Protects /api/system/* cron callbacks |

Note: the owner previously shared a working `.env.local` containing real credentials. It was used only for local reference and is NOT committed; rotate the exposed secrets before production.
