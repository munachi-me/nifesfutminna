# NIFES FUTMinna Digital Ecosystem

Greenfield build of the NIFES FUTMinna platform: public website, verified student member portal, and scoped administration for the **Gidan Kwano (GK)** and **Bosso** campuses. Governed by the approved *System Blueprint v1.0* and the *Implementation Master Prompt* (both supplied by the project owner).

## Stack

Next.js 15 (App Router) · TypeScript (strict) · Tailwind CSS · PostgreSQL + Prisma (Prisma Postgres initially) · Better Auth (email/password) · Netlify · Google Drive storage · Resend email · Sentry · GitHub Actions (CI + nightly encrypted backups) · Vitest · Playwright · PWA.

## Quick start

```bash
npm install
cp .env.example .env.local        # fill in real values (placeholders only in the repo)
npx prisma generate
npx prisma migrate deploy         # or: npm run db:migrate for dev
npm run db:seed                   # reference data ONLY: campuses, permission catalog, roles, leadership positions
npm run dev                       # http://localhost:3000
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` / `lint` / `format` | quality gates |
| `npm test` | Vitest unit/integration suites |
| `npm run test:e2e` | Playwright |
| `npm run db:migrate` / `db:deploy` / `db:seed` / `db:generate` | Prisma |

## Structure

- `src/app/(public)` — public website · `src/app/(auth)` — login/register/reset · `src/app/(member)` — member portal · `src/app/admin` — scoped administration · `src/app/api` — auth, health, attendance check-in, authorized file retrieval, service intake, cron callbacks.
- `src/lib/rbac` — granular, scope-aware authorization (no single admin boolean) · `src/modules` — business services · `src/lib/files` — Drive backend + private-file rules.
- `prisma/schema.prisma` — full data model · `prisma/seed.ts` — safe reference data only (never fake students).
- `docs/` — SYSTEM_BLUEPRINT, ARCHITECTURE, DATA_MODEL, ROLES_AND_PERMISSIONS, SECURITY_AND_PRIVACY, FILE_STORAGE, BACKUPS_AND_RECOVERY, DEPLOYMENT, ENVIRONMENT_VARIABLES, TESTING, ADMIN_GUIDE, USER_GUIDE, CHANGELOG, DECISIONS.

## Domains

One deployment serves both hostnames via host-aware middleware: `nifesfutminna.com.ng` (public) and `app.nifesfutminna.com.ng` (portal; admin under `/admin`). Cookies stay host-only. DNS/Netlify steps: `docs/DEPLOYMENT.md`.

## Status

Phases 0–1 foundation implemented (schema, RBAC core, services, pages, tests, CI, backups, docs). Remaining before launch: migrate + seed against live Prisma Postgres, provider POCs (Netlify/Drive/Resend/Sentry), 2FA wiring, Playwright journeys on a live deploy, and the open decisions in `docs/DECISIONS.md`. A backup is not proven until a restore test succeeds.

## Security notes

- Never commit `.env.local`. Rotate any credential previously shared in plaintext.
- Attendance uses ONE static QR per session (owner decision) — it cannot prove physical presence; supervision remains required. Geolocation is intentionally absent.
- The audit log is append-only; no application path edits or deletes it.
