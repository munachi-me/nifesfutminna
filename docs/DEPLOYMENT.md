# Deployment (Vercel)

## Project setup

Import the GitHub repository into Vercel as a Next.js project. One deployment serves both hostnames; host-aware routing is handled by `middleware.ts`.

Use these Vercel project settings:

- **Framework preset:** Next.js
- **Node.js:** 22.x
- **Build command:** `npm run vercel-build`
- **Install command:** leave the default, or use `npm install`
- **Output directory:** leave automatic (`.next`)

Vercel auto-detects the Next.js application, so no deployment shim is required.

The current production deployment is `https://nifesfutminna.vercel.app`. The legacy `www.nifesfutminna.com.ng` host serves a different deployment and does not expose `/api/cron/maintenance`; use the Vercel production origin for scheduled jobs until the custom domain is attached to this project.

## Build and Prisma generation

`npm run vercel-build` delegates to `npm run build`. The `prebuild` hook runs `scripts/migrate-production.mjs`, and `npm run build` runs `prisma generate` before `next build`. The `postinstall` script also regenerates the Prisma Client after dependency installation. This prevents a cached or stale Prisma Client from causing type errors such as a relation missing from `UserInclude`.

If Vercel reports a Prisma type error after a schema change, clear the project’s build cache and redeploy. Do not commit generated client files.

## Database

1. Provision one PostgreSQL database shared by GK and Bosso.
2. Set `DATABASE_URL_POOLED` in Vercel for normal application connections. Set `DATABASE_URL` to the direct provider connection for migrations and backups.
3. Run `npx prisma migrate deploy` against `DATABASE_URL` before the release.
4. Seed once with `npm run db:seed`. The seed creates both campus rows and is idempotent.
5. Do not run `prisma migrate dev` in production.
6. `prisma migrate status` must be clean before release.

The current schema does not require `DIRECT_URL`.

## Production migrations

The `prebuild` hook runs `scripts/migrate-production.mjs`:

- when `VERCEL_ENV=production`, it runs `prisma migrate deploy`;
- on previews, local builds and CI it skips migrations.

Set the Vercel **Build Command** to `npm run vercel-build` so this hook runs. Preview deployments never modify the production database. Production builds fail before publishing if a migration cannot be applied, instead of deploying application code against an outdated schema.

`DATABASE_URL` must be the direct PostgreSQL connection for migrations. `DATABASE_URL_POOLED` remains the runtime connection.

## Environment variables

Set every required variable in **Vercel → Project → Settings → Environment Variables**. Apply production values to the Production environment and keep preview or development values separate. At minimum:

- `NEXT_PUBLIC_APP_NAME`
- `NEXT_PUBLIC_APP_URL`
- `PRIMARY_DOMAIN`
- `DATABASE_URL_POOLED` (runtime) and `DATABASE_URL` (direct migrations/backups)
- `BETTER_AUTH_URL` (production HTTPS origin)
- `BETTER_AUTH_SECRET`
- `SAU`, `SAP` (optional Super Administrator bootstrap; leave unset to disable)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`
- `CRON_SECRET`
- `MAX_IMAGE_MB`, `MAX_PDF_MB`, `MAX_DOC_MB` where custom limits are required

Server credentials never use a `NEXT_PUBLIC_` prefix and are never exposed to the browser.

## Scheduled maintenance and backups

The application exposes `/api/cron/maintenance`, protected by `Authorization: Bearer $CRON_SECRET`.

GitHub Actions runs the maintenance job every 15 minutes through `.github/workflows/maintenance.yml`. It expires attendance windows, records storage usage, sends program reminders, publishes/sends birthday notifications, and removes expired birthday notes and notifications. Access checks enforce expiry immediately; GitHub schedules can be delayed, so the cron is a cleanup mechanism, not the access-control boundary.

Repository secrets required by that workflow:

- `APP_URL` — the Vercel production origin, such as `https://nifesfutminna.vercel.app`
- `CRON_SECRET` — the same value as the Vercel production environment

The monthly database backup workflow, `.github/workflows/backup.yml`, also requires:

- `DATABASE_URL` — the direct PostgreSQL connection
- `BACKUP_PASSPHRASE` — the GPG passphrase used to encrypt the dump
- `APP_URL` and `CRON_SECRET` for status and failure alerts

These are GitHub Actions secrets, not Vercel environment variables. The application itself only needs `CRON_SECRET`.

## Upload size limits

Vercel Functions cap request bodies at **4.5 MB**, including multipart overhead. `next.config.ts` sets the Next.js Server Action limit to 6 MB, but that does not raise Vercel’s platform cap.

Keep image uploads below the Vercel cap, or implement direct-to-Cloudinary signed uploads for larger files. PDFs and other documents cannot exceed the function request limit through Server Actions; use a direct upload flow for large PDFs. Cloudinary credentials remain server-only.

## Authentication

- `BETTER_AUTH_URL` must match the deployed origin.
- Trusted origins must include the production host or hosts.
- Cookies are host-only; the public and app hosts share one deployment through `middleware.ts`.
- Verify login, registration and password reset on the deployed HTTPS origin, not only locally.
- Administrator login uses the member’s existing email and password at `/admin/login`, then a selected position. No second database account is created.
- The Super Administrator logs in at `/super-admin/login` with `SAU`/`SAP` from the environment. Changing those values invalidates existing Super Administrator cookies.

## Checks before release

```bash
npm run typecheck
npm run lint
npm test
npm run build
npx prisma migrate status
```

Also verify: public pages, registration and automatic membership, a unit application and decision, a family application and decision, a campus-scoped admin denial, a private file download, and an email send or recorded failure.

## Vercel limitations

A successful local build does not guarantee a successful Vercel deployment. Verify the build command, Node.js version, environment variables, build logs and cold-start behaviour after the first deploy. Vercel Functions have execution-time and request-body limits. Free-tier limits are not guaranteed indefinitely; monitor them. GitHub Actions schedules are separate from Vercel and may be delayed.
