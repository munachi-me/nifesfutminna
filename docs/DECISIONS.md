# Decisions Register

## Confirmed by owner (implemented as specified)
See docs/SYSTEM_BLUEPRINT.md — one platform, GK+Bosso scope, greenfield, selected stack, static QR (no rotation), pending verification gate, family stability, campus isolation, 2FA policy, session expiries, no audio/video uploads, no geolocation.

## Open decisions — owner confirmation REQUIRED (not invented in code)
1. Exact central executive positions and number (Central President + Central Vice President drawn from campus Presidents confirmed; further roles TBD).
2. Exact campus executive positions and permission mapping (seeded defaults are templates, not policy).
3. Verification evidence checklist and practical procedure (schema field ready; content TBD).
4. Academic level change approver/evidence/period process.
5. Final per-type file size limits (defaults provided in FILE_LIMITS, configurable).
6. Google Drive account vs shared-drive configuration, quotas, deletion recovery (service-account limitations must be validated).
7. Retention periods and applicable legal/privacy obligations.
8. Final approved brand colors/typography beyond the provided logo assets (blue #3b3b98 / pink ~#e91e8c sampled from logo as interim).
9. Approval routing for unusual programs and services (defaults per spec 5.5, configurable).
10. Additional attendance anti-sharing controls beyond static QR + window + duplicates + supervision (none added; geolocation forbidden).
11. Provider free-tier limits and production suitability (Netlify, Prisma Postgres, Resend, Drive) — validate before launch and periodically.
12. Domain registrar access and DNS control.
13. Whether DCG must be prioritized into the first public release.

## Incident note
The owner's `.env.local` containing live-looking secrets (database URL, Better Auth secret, Cloudinary keys, Resend key) was shared in plaintext. Recommendation: rotate all of those credentials and never transmit secrets in chat.
