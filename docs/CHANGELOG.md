# Changelog

## 0.1.0 — 2026-12-04 (Phase 0/1 foundation, greenfield)
- Fresh repository: Next.js 15 + TypeScript (strict) + Tailwind 4, Netlify config, host-aware middleware, PWA manifest + conservative service worker.
- Prisma schema covering identity/RBAC, organization (campuses, units, families, DCG, leadership), verification, programs, announcements, static-QR attendance, services, Drive-backed files, notifications, append-only audit, backups/incidents/alerts.
- Better Auth email/password integration + session policy (30d member / 12h admin) + login rate limiting.
- RBAC core: 25 granular permission keys, scoped role assignments, campus isolation, verification authority rules.
- Services: verification (decide/resubmit/appeal), membership (unit/family decisions, suspension with audit), programs (scoped create/approve/cancel, registration + capacity), attendance (session open/close, static QR token, check-in rules, manual marking, audited corrections), files (validation, Drive upload, authorized private streaming), notifications (in-app + Resend abstraction), audit.
- Pages: full public site, auth pages, member portal, admin dashboards (verification/members/programs/announcements/attendance/services/audit/system/leadership), app-entry, offline fallback.
- APIs: Better Auth handler, health, attendance check-in, authorized file retrieval, public service intake, cron backup-status/alert callbacks.
- Tests: Vitest suites mapping Master Prompt §16 items (12 executed offline), Playwright smoke specs.
- CI (lint/typecheck/unit/e2e + Postgres service) and nightly encrypted backup workflow.
- Docs: 14 documents under /docs + README.
