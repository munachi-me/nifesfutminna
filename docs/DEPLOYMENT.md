# Deployment (Netlify)

## Build

`netlify.toml` uses:

```toml
[build]
  command = "npm run build"
  publish = ".next"

[[plugins]]
  package = "@netlify/plugin-nextjs"
```

Node.js 22 is configured. `npm run build` runs `prisma generate` before `next build`, and the `postinstall` script also regenerates the Prisma Client after dependency installation. This prevents a cached or stale Prisma Client from causing type errors such as a relation missing from `UserInclude`.

If Netlify reports a Prisma type error after a schema change, clear the site's build cache and redeploy. Do not commit generated client files.

## Database

1. Provision two PostgreSQL databases: one for GK and one for Bosso.
2. Set `DATABASE_URL_POOLED_A` and `DATABASE_URL_POOLED_B` in Netlify. Each campus database contains only its own campus row.
3. Run `DATABASE_URL=<campus-url> npx prisma migrate deploy` against each production database before the release.
4. Seed each database once: `DATABASE_URL=<campus-url> SEED_CAMPUS=GK npm run db:seed` and `DATABASE_URL=<campus-url> SEED_CAMPUS=BOSSO npm run db:seed`. The seed is idempotent.
5. Do not run `prisma migrate dev` in production.
6. Keep both databases on the same migration revision; `prisma migrate status` must be clean for each.

The current schema does not require `DIRECT_URL`.

## Environment

Set every required variable from `.env.example` in Netlify. Keep production secrets separate from development. At minimum:

- `DATABASE_URL_POOLED_A`, `DATABASE_URL_POOLED_B`
- `BETTER_AUTH_URL` (production HTTPS origin)
- `BETTER_AUTH_SECRET`
- `SAU`, `SAP` (optional Super Administrator bootstrap; leave unset to disable)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`
- `PRIMARY_DOMAIN`
- `CRON_SECRET`

## Scheduled maintenance

Call `/api/cron/maintenance` with `Authorization: Bearer $CRON_SECRET` on a schedule. Run it hourly so the 2-hour program reminder window is not missed. The same job expires attendance windows, records storage usage and sends idempotent program reminders.

## Upload size limits

`next.config.ts` sets the Server Action body limit to `6mb` so a 5 MB profile photo fits with multipart overhead. Netlify's synchronous function payload limit is 6 MB; do not raise the Server Action limit above that without changing the hosting model. Cloudinary credentials remain server-only.

## Authentication

- `BETTER_AUTH_URL` must match the deployed origin.
- Trusted origins must include the production host(s).
- Cookies are host-only; the public and app hosts share one deployment through `middleware.ts`.
- Verify login, registration and password reset on the deployed HTTPS origin, not only locally.
- Administrator login uses the member's existing email and password at `/admin/login`, then a selected position. No second database account is created.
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

## Netlify limitations

A successful local build does not guarantee a successful Netlify deployment. Verify the plugin version, Node version, environment variables, build logs and cold-start behaviour after the first deploy. Free-tier limits are not guaranteed indefinitely; monitor them.
