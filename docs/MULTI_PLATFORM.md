# Multi-platform ecosystem

NIFES FUTMinna has one backend and four delivery surfaces:

| Surface | Location | Auth | Notes |
|---|---|---|---|
| Desktop web | Next.js `src/app` | Better Auth cookie session | Full member and scoped admin experience |
| Mobile web / PWA | Same Next.js app | Better Auth cookie session | Installable manifest, service worker and Web Push |
| Android / iOS | `apps/mobile` (Expo Router) | Better Auth bearer token | Native navigation, SecureStore, Expo Push |
| Shared API | `src/app/api/mobile/v1` | Bearer token | Same services and permissions as the web app |

There is no second database and no duplicated member identity. The mobile app calls server-side services that already enforce campus, unit, family, gender and resource scope.

## Authentication

1. `POST /api/mobile/v1/auth/login` accepts email or username plus password.
2. Better Auth signs the member in and the bearer plugin returns a session token.
3. The app stores only that token in `expo-secure-store`.
4. Every native request sends `Authorization: Bearer <token>`.
5. `src/lib/auth/mobile.ts` resolves the token through Better Auth's own handler, so expiry, revocation and account status behave exactly like the web session.
6. `src/lib/auth/actor.ts` builds the same permission actor for web and native requests.

Email verification is required before onboarding. Registration sends a six-digit OTP; `POST /auth/verify-email` accepts it. Onboarding requires name, phone, gender, campus, level, department, location, birthday and a profile photo, then calls the existing `completeRegistration` service.

Passwords are never stored in the app. A password reset link opens the web reset flow. The app also accepts a reset token from email.

## Mobile API

All routes live under `/api/mobile/v1` and return `Cache-Control: no-store`.

| Route | Purpose |
|---|---|
| `POST /auth/register`, `/auth/login`, `/auth/verify-email`, `/auth/resend-verification`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/logout` | Account lifecycle |
| `GET/PATCH /me` | Current profile |
| `POST /me/complete` | Onboarding with optional base64 photo |
| `POST /me/photo` | Replace profile photo |
| `GET /dashboard` | Home dashboard |
| `GET /directory`, `GET /directory/[memberId]` | Member directory |
| `GET /community` | Units, families and DCG for the member's campus |
| `POST /community/units/[unitId]/apply`, `/leave` | Unit membership actions |
| `POST /community/units/applications/[id]/withdraw` | Withdraw a pending unit application |
| `POST /community/families/[familyId]/apply` | Family application |
| `POST /community/dcg/[groupId]/join` | DCG request |
| `GET /birthdays` | Today, week and month birthdays |
| `GET/POST /birthday-notes`, `GET /birthday-notes/[noteId]` | Birthday notes |
| `GET /notifications`, `POST /notifications/[id]/read`, `POST /notifications/read-all` | Inbox |
| `GET/PATCH /notification-preferences` | Delivery preferences |
| `GET/POST /attendance` | History and QR/manual check-in |
| `GET /announcements` | Member-visible announcements |
| `GET /programs`, `POST /programs/[id]/register` | Programs and registration |
| `GET /admin`, `POST /admin/applications` | Scoped leadership overview and decisions |
| `POST/DELETE /devices` | Expo/Web Push device registration |

The API intentionally does not expose a second authorization model. It calls `applyToUnit`, `decideFamilyApplication`, `checkInByToken`, `sendBirthdayNote`, `registerForProgram` and the other existing services.

## Push notifications

`notify()` still creates the in-app record first. It then attempts a device push when the member has push enabled and the category is enabled. Email is used as a fallback when no push was delivered, and security/account notices always use email when requested.

### Expo Push

`apps/mobile` requests an Expo push token and registers it at `POST /api/mobile/v1/devices`. Expo routes the message to FCM/APNs using the EAS project credentials. Add `EXPO_PUBLIC_EAS_PROJECT_ID` to the mobile build; without it the app still works and simply skips native push registration.

The server validates Expo token shapes, stores the ticket returned for each accepted push and checks Expo receipts in the scheduled maintenance run. Tokens that Expo reports as unregistered or invalid are disabled. A device that refreshes its token disables its previous token for the same member.

EAS profiles and device installation steps are in `docs/MOBILE_EXPO_EAS.md`.

### Web Push

Generate VAPID keys once:

```bash
npx web-push generate-vapid-keys
```

Set `WEB_PUSH_VAPID_PUBLIC_KEY`, `WEB_PUSH_VAPID_PRIVATE_KEY` and `WEB_PUSH_VAPID_SUBJECT` on the deployment. The browser subscribes from **Member Settings → Notifications → Enable on this device**. The service worker handles `push` and `notificationclick` without caching authenticated pages.

## Mobile development

```bash
cd apps/mobile
npm install
EXPO_PUBLIC_API_URL=http://localhost:3000 npx expo start
```

For a real device, use a LAN URL or a tunnel. For push on Android/iOS, use a development or preview build, not Expo Go, because remote push is not available in Expo Go on current SDKs.

```bash
cd apps/mobile
npx expo run:android            # local development build
npx expo start --dev-client     # connect to a local dev build
npx eas-cli build --platform android --profile preview
npx eas-cli build --platform ios --profile preview
```

EAS project setup, credentials, app identifiers and physical-device test steps are in `docs/MOBILE_EXPO_EAS.md`.

Type check the app independently:

```bash
npx tsc --noEmit -p apps/mobile/tsconfig.json
```

The root TypeScript project excludes `apps/mobile`; the mobile app has its own Expo TypeScript configuration.

## PWA

- `public/manifest.webmanifest` declares standalone display, app icons, shortcuts and `/dashboard` as the start URL.
- `public/sw.js` caches only the offline fallback and public shell assets. It never caches `/api`, `/admin`, `/files` or authenticated pages.
- `PwaStore` is a non-wrapping client store mounted by `PwaListener`; it registers the worker, captures `beforeinstallprompt` and manages Web Push without wrapping page content.
- `/download` is the public installation and information page. Public "Join us" links point there rather than directly at registration.

## Deployment notes

- Next.js deployment is unchanged; Vercel remains the web host.
- Add the Web Push and mobile public environment variables to the web deployment.
- Add `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_EAS_PROJECT_ID` to each EAS environment.
- Run `npx prisma migrate deploy` before deploying the web app so `PushDevice`, its Expo receipt columns and `NotificationPreference.pushEnabled` exist.
- Native builds need EAS credentials for FCM/APNs. Do not commit keystores, service account JSON, `google-services.json` or `.p8` files.
- The scheduled maintenance workflow checks Expo receipts; keep `CRON_SECRET` configured on the deployment.

## Security boundaries

- The bearer token is stored in the OS keychain/keystore through SecureStore.
- Push device tokens are tied to the authenticated user; disabling a device only affects that user's row.
- Expo token values are shape-validated before storage, and Web Push endpoints must use HTTPS.
- Private member contact details and attendance remain scoped on the server.
- The mobile app never receives Cloudinary, SMTP or Expo server secrets.
- Device registration is rate-limited only by the authenticated session; invalid tokens are disabled after Expo tickets or receipts report them.
