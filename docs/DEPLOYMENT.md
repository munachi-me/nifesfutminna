# Deployment (Netlify)

1. Push the repo to a fresh GitHub repository (e.g. `nifes-futminna`).
2. Netlify → Add new site → Import from Git. Build command `npm run build`, plugin `@netlify/plugin-nextjs` (already in `netlify.toml`).
3. Set environment variables from `.env.example` (DATABASE_URL, BETTER_AUTH_SECRET, RESEND_API_KEY, EMAIL_FROM, GOOGLE_DRIVE_*, SENTRY_DSN, CRON_SECRET, PRIMARY_DOMAIN=nifesfutminna.com.ng).
4. Run `npx prisma migrate deploy` (one-off job or release step) and `npm run db:seed` for reference data.
5. Domains:
   - `nifesfutminna.com.ng` → A/CNAME to Netlify load balancer (Netlify DNS panel gives exact values).
   - `www.nifesfutminna.com.ng` → CNAME, Netlify redirect to canonical.
   - `app.nifesfutminna.com.ng` → CNAME to the same site; the middleware serves the app experience on the `app.` host and keeps cookies host-only.
6. HTTPS certificates provision automatically (Let's Encrypt).
7. Resend: verify the sending domain, add SPF/DKIM/DMARC records at the registrar.
8. GitHub secrets for CI/backup: DATABASE_URL, BACKUP_PASSPHRASE, APP_URL, CRON_SECRET.
9. Cost note: free tiers are the priority but NOT guaranteed indefinitely — monitor Netlify build minutes, Prisma Postgres quotas, Resend volume, Drive quota; keep the architecture portable.
