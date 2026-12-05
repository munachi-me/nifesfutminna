# Testing

- Unit/integration: Vitest (`npm test`). E2E: Playwright (`npm run test:e2e`). CI: `.github/workflows/ci.yml` runs lint, typecheck, unit tests, and e2e on a Postgres service.
- Spec-mapped coverage (Master Prompt §16):
  - tests 1–5 campus isolation + status gates → `tests/unit/rbac.test.ts`
  - test 6 unit head vs other units, test 8 delegated exec granularity → `tests/unit/rbac.test.ts`
  - test 9 central cross-campus per permissions, test 10 follow-up secretary scope → `tests/unit/rbac.test.ts`
  - test 11 private file authorization → `tests/unit/file-access.test.ts`
  - tests 12–14 duplicate/closed-session rejection + correction audit → `tests/unit/attendance.test.ts`
  - test 18 resubmission/appeal → `tests/unit/verification.test.ts`
  - test 16 multiple units, test 17 family stability, zonal conflict → `tests/unit/verification.test.ts`
  - test 19 graduated access loss → `tests/unit/rbac.test.ts`
- Tests 7, 15, 20 and full Playwright journeys require a live database + Better Auth runtime (Phase 1 verification on a real deploy); they are specified, not yet executable offline.
