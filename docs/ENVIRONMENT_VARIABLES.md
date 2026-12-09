# Environment variables

Copy `.env.example` to `.env.local`. Never commit `.env.local`. Production values belong in Netlify's environment settings and must differ from development secrets.

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_NAME` | No | Public application name |
| `NEXT_PUBLIC_APP_URL` | Yes | Public application origin |
| `PRIMARY_DOMAIN` | Production | Public domain used by host-aware routing |
| `BETTER_AUTH_URL` | Yes | Better Auth origin; must match the deployed HTTPS origin |
| `BETTER_AUTH_SECRET` | Yes | Long random secret used by Better Auth and signed administrator sessions |
| `SAU` | No | Super Administrator username; set with `SAP` to enable environment login |
| `SAP` | No | Super Administrator password; set with `SAU` to enable environment login |
| `DATABASE_URL_POOLED_A` | Yes | Pooled PostgreSQL connection for the GK campus database |
| `DATABASE_URL_POOLED_B` | Yes | Pooled PostgreSQL connection for the Bosso campus database |
| `DATABASE_URL` | CLI/seed | Migration and seed connection; point it at one campus database at a time |
| `SEED_CAMPUS` | Seed | `GK` or `BOSSO`; limits reference-data seeding to that campus |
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

`DIRECT_URL` is not required by the current provider and Prisma configuration, so it is not included. `DATABASE_URL_POOLED_A` and `DATABASE_URL_POOLED_B` are required at runtime; the application refuses to route a campus query when its URL is missing.

## Rules

- No server credential may use a `NEXT_PUBLIC_` prefix.
- Never log credentials or full email bodies.
- Rotate any credential that has been shared in plaintext.
- Keep production and development secrets separate.
- `CLOUDINARY_API_SECRET` and `SMTP_PASSWORD` are read only on the server.
- `SAU` and `SAP` create no database account. They are checked only by the Super Administrator login and should be rotated through the deployment environment.
