# Environment variables

Copy `.env.example` to `.env.local`. Never commit `.env.local`. Production values belong in Vercel's environment settings and must differ from development secrets.

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_NAME` | No | Public application name |
| `NEXT_PUBLIC_APP_URL` | Yes | Public application origin |
| `PRIMARY_DOMAIN` | Production | Public domain used by host-aware routing |
| `BETTER_AUTH_URL` | Yes | Better Auth origin; must match the deployed HTTPS origin |
| `BETTER_AUTH_SECRET` | Yes | Long random secret used by Better Auth and signed administrator sessions |
| `SAU` | No | Super Administrator username; set with `SAP` to enable environment login |
| `SAP` | No | Super Administrator password; set with `SAU` to enable environment login |
| `DATABASE_URL` | Yes | Direct PostgreSQL connection used by Prisma CLI, migrations, seed and `pg_dump` |
| `DATABASE_URL_POOLED` | Yes for runtime | Normal pooled application connection; the Prisma client prefers it and falls back to `DATABASE_URL` when empty |
| `CLOUDINARY_CLOUD_NAME` | Yes for uploads | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Yes for uploads | Cloudinary server-side API key |
| `CLOUDINARY_API_SECRET` | Yes for uploads | Cloudinary server-side API secret |
| `MAX_IMAGE_MB` | No | Image upload limit; default 5 |
| `MAX_PDF_MB` | No | PDF upload limit; default 25 |
| `MAX_DOC_MB` | No | Other document limit; default 15 |
| `SMTP_HOST` | Email | Defaults to `smtp.gmail.com` |
| `SMTP_PORT` | Email | Defaults to `587` |
| `SMTP_USER` | Email | NIFES Gmail address |
| `SMTP_PASSWORD` | Email | Gmail App Password, never the account password |
| `EMAIL_FROM` | Email | From name/address |
| `CRON_SECRET` | Scheduled tasks | Protects the maintenance endpoint |
| `WEB_PUSH_VAPID_PUBLIC_KEY` | Web Push | VAPID public key served to browsers |
| `WEB_PUSH_VAPID_PRIVATE_KEY` | Web Push | VAPID private key; server-only |
| `WEB_PUSH_VAPID_SUBJECT` | Web Push | `mailto:` contact for the push service |
| `EXPO_ACCESS_TOKEN` | Optional | Enhanced security token for the Expo Push Service; server-only |
| `EXPO_PUBLIC_API_URL` | Mobile build | API origin baked into the Expo app; use HTTPS outside emulators |
| `EXPO_PUBLIC_EAS_PROJECT_ID` | Mobile push | EAS project ID used to request Expo push tokens |
| `APP_VARIANT` | Mobile build | `development`, `preview` or `production`; selects app name, scheme and bundle identifiers |
| `NEXT_PUBLIC_ANDROID_APK_URL` | Optional | Public Android APK link shown on `/download` |
| `NEXT_PUBLIC_IOS_APP_URL` | Optional | Public iOS/TestFlight link shown on `/download` |

`DIRECT_URL` is not required by the current provider and Prisma configuration, so it is not included. One database serves both campuses; there are no campus-specific connection variables.

## Rules

- No server credential may use a `NEXT_PUBLIC_` prefix.
- Never log credentials or full email bodies.
- Rotate any credential that has been shared in plaintext.
- Keep production and development secrets separate.
- `CLOUDINARY_API_SECRET` and `SMTP_PASSWORD` are read only on the server.
- `SAU` and `SAP` create no database account. They are checked only by the Super Administrator login and should be rotated through the deployment environment.
