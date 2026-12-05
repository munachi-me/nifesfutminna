# Security and Privacy

- **Auth**: Better Auth email/password only; min 10-char passwords; no mandatory email verification; no social/phone login.
- **Sessions**: HTTP-only, SameSite=Lax, Secure in production, host-only (no cross-subdomain). Member inactivity 30 days; admin inactivity 12 hours (`src/lib/auth/session.ts`). Sensitive admin actions should require fresh auth (threshold constant provided).
- **Rate limiting**: sliding window (5 attempts / 15 min) with progressive delay, no permanent lockout (`src/lib/auth/rate-limit.ts`). In-memory store — swap for a shared store before multi-instance production.
- **2FA**: mandatory for Super Admin, central executives, campus administrators; optional for others (schema + settings UI present; provider wiring is Phase 4 hardening). Recovery codes modeled.
- **Privacy**: phone/email private from ordinary members; contact visible only to scoped administrators (`members:read.contact` within their scope). Attendance private to member + authorized officers. Profile correction requests supported.
- **Recovery**: time-limited single-use email reset (Better Auth); lost-email manual recovery requires authorized administrator verification and is audited.
- **Account lifecycle**: deactivation request → review → disable; graduates retain account/history but lose student-only access; deletion restricted to authorized administrators and audited. Retention periods NOT invented — pending owner/legal confirmation.
- **Breach process**: contain, alert Super Admin + leadership, preserve evidence, identify affected, notify where required, record incident (SystemIncident), review controls.
- **Encryption**: provider encryption in transit/at rest; no secrets in source; keys separate from backups. Application-level encryption reserved for justified sensitive fields.
- **Logging**: redact tokens, passwords, reset links, private URLs; SecurityEvent records logins, password/email changes, new devices, suspension/reactivation.
- **Known limitation**: in-memory rate limiting and the single-node assumption; review before scale-out.
