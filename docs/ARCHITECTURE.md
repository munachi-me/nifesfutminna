# Architecture

Modular monolith: one Next.js 15 (App Router) application serving both hostnames, one PostgreSQL database, feature modules with explicit boundaries.

```
nifes-futminna/
├── prisma/schema.prisma        # full data model + enums
├── prisma/seed.ts              # reference data ONLY (campuses, permission catalog, roles, leadership positions, family identity)
├── src/
│   ├── app/
│   │   ├── (public)/           # public website: /, about, campuses, programs, announcements, services, contact, privacy, terms
│   │   ├── (auth)/             # login, register, forgot-password, reset-password
│   │   ├── (member)/           # dashboard, profile, programs, announcements, units, families, dcg, attendance, notifications, settings/security
│   │   ├── admin/              # scoped administration (server-gated, per-page permission checks)
│   │   ├── app-entry/          # app-host landing (middleware rewrite on app.* host)
│   │   ├── offline/            # PWA offline fallback
│   │   └── api/                # auth (Better Auth), health, attendance check-in, files/[id], services intake, system cron callbacks
│   ├── lib/
│   │   ├── rbac/               # permission catalog + scoped authorization (can(), canVerifyStudents())
│   │   ├── auth/               # Better Auth config, session policy, rate limiting, server actor resolution
│   │   ├── files/              # Drive backend + private-file authorization rules
│   │   ├── api/                # route-handler guards (requirePermission)
│   │   └── db/                 # Prisma client singleton
│   ├── modules/                # business services: attendance, verification, membership, programs, files, notifications, audit
│   └── components/             # shared brand + UI primitives
├── middleware.ts               # host-aware routing (public vs app host), host-only cookies
├── tests/unit | tests/e2e      # Vitest + Playwright
└── .github/workflows/          # ci.yml, backup.yml (nightly encrypted pg_dump)
```

Rules enforced:
- No business logic in React components; services in `src/modules`, authorization in `src/lib/rbac`.
- Server-side authorization on every protected read/write (`can()` / `requirePermission()` / per-page checks). Hiding UI is not authorization.
- Audit log is append-only; the application exposes no update/delete path for it.
- Host-only session cookies (no cross-subdomain broadening).
