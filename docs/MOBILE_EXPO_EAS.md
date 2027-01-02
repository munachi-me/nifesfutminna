# Mobile builds, EAS and push notifications

The native app lives in `apps/mobile` and uses Expo SDK 58 with Expo Router. It
shares one backend, one database and one authorization model with the web app.
This guide covers the Expo project link, EAS build profiles, Android/iOS
installation and Expo Push delivery.

## App identity

| Variant | App name | Android package | iOS bundle ID | Scheme |
|---|---|---|---|---|
| Production | NIFES FUTMinna | `ng.nifesfutminna.app` | `ng.nifesfutminna.app` | `nifesfutminna` |
| Preview | NIFES FUTMinna Preview | `ng.nifesfutminna.app.preview` | `ng.nifesfutminna.app.preview` | `nifesfutminna-preview` |
| Development | NIFES FUTMinna Dev | `ng.nifesfutminna.app.development` | `ng.nifesfutminna.app.development` | `nifesfutminna-development` |

`APP_VARIANT` selects the variant at build time. The production identifiers are
the permanent identifiers and must not be changed after the first store
release. The preview and development variants are separate installable apps so
they can coexist on a test device.

The EAS project slug remains `nifes-futminna` for every variant. Do not create a
second Expo project for preview or development.

## App identity assets and theme

The Expo app uses the official NIFES logo for every launcher surface:

| Asset | Purpose |
|---|---|
| `apps/mobile/assets/icon.png` | 1024 × 1024 iOS/store icon with the logo on a white field |
| `apps/mobile/assets/android-icon-foreground.png` | Android adaptive foreground inside the safe zone |
| `apps/mobile/assets/android-icon-background.png` | Android adaptive background |
| `apps/mobile/assets/android-icon-monochrome.png` | Android 13+ themed icon |
| `apps/mobile/assets/splash-icon.png` | Light and dark splash artwork |
| `apps/mobile/assets/favicon.png` | Expo web favicon |

`app.config.ts` sets `userInterfaceStyle: "automatic"` and provides a light and
dark splash configuration. The native theme is stored in SecureStore under
`nifes.mobile.themeMode` and supports Light, Dark and System. It is separate
from the web theme, which remains in `localStorage` under `nifes-theme`.

Members can switch theme from More → Appearance or Settings → Appearance. The
choice applies immediately across the member and admin portals, including the
tab bar, cards, inputs, status bar and Android navigation bar.

## Member and admin parity

The native app shares the web authorization model through
`/api/mobile/v1`. It now covers:

- Member dashboard, directory, programs, announcements, attendance, birthdays,
  birthday notes, notifications and profile settings.
- Portal switcher for members who hold an active scoped admin position.
- Admin announcements with server-checked audience choices.
- Admin programs with campus, unit, family and DCG scopes.
- Admin attendance sessions, static event QR links, manual marking and
  close/reopen controls.
- Admin member search with campus and gender scope enforced by the server.
- Private prayer requests, external service requests and training certificate
  verification links.

Server-only credentials remain out of the mobile bundle. The app only reads
`EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_EAS_PROJECT_ID`.

## One-time Expo project setup

EAS needs an Expo account. This is separate from the app's member accounts.

```bash
cd apps/mobile
npx eas-cli login
npx eas-cli init
```

The project is linked to `@munachi-me/nifes-futminna` with project ID
`decd5e90-65ec-4097-ba25-72dadb812048`. The ID is public and is committed in
`apps/mobile/app.config.ts` as the fallback. `EXPO_PUBLIC_EAS_PROJECT_ID` can
override it per EAS environment.

If the project has to be recreated, run `eas init`, then update that fallback.

Create the three EAS environments in the Expo dashboard:

| EAS environment | Purpose | Required variables |
|---|---|---|
| `development` | Dev-client builds against a local or staging API | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_EAS_PROJECT_ID` |
| `preview` | Installable QA builds | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_EAS_PROJECT_ID` |
| `production` | Store builds | `EXPO_PUBLIC_API_URL=https://nifesfutminna.com.ng`, `EXPO_PUBLIC_EAS_PROJECT_ID` |

`EXPO_PUBLIC_API_URL` must be an HTTPS origin reachable by the device. A
`localhost` URL only works on an emulator or with a tunnel. Do not ship a local
URL in the production profile.

## Build profiles

`apps/mobile/eas.json` defines:

| Profile | Use | Android output | iOS output |
|---|---|---|---|
| `development` | Dev client with fast refresh and native debugging | APK | Development build |
| `preview` | Internal QA, push testing and stakeholder review | APK | Internal distribution |
| `production` | Store submission | AAB | IPA |

Build commands:

```bash
cd apps/mobile
npx eas-cli build --platform android --profile preview
npx eas-cli build --platform ios --profile preview
npx eas-cli build --platform all --profile production
```

The preview Android build produces an APK link that can be installed directly.
An iOS internal build requires an Apple Developer account and registered device
UDIDs. For a public iOS install path, use TestFlight or the App Store through
`eas submit`.

## Android credentials

EAS can generate and store the Android keystore:

```bash
cd apps/mobile
npx eas-cli credentials --platform android
```

Choose the EAS-managed keystore option. Keep the keystore and its passwords in
EAS; never commit them.

Expo Push uses FCM on Android. In the Expo dashboard, upload the Firebase
service account credentials for the Android app. EAS also needs the matching
`google-services.json` when FCM configuration is required. Do not commit that
file if it contains private project values; add it through EAS credentials or
the Expo dashboard.

## iOS credentials and push

An Apple Developer account is required for device builds and push:

```bash
cd apps/mobile
npx eas-cli credentials --platform ios
```

EAS manages the distribution certificate, provisioning profile and APNs key.
For internal distribution, register tester devices first:

```bash
npx eas-cli device:create
```

Then rebuild the preview profile so the new devices are included in the
provisioning profile.

## Push notification flow

1. The member signs in and completes onboarding.
2. `PushProvider` asks for notification permission and registers the device
   with `POST /api/mobile/v1/devices`.
3. The server validates the Expo token shape, ties the row to the authenticated
   member and stores it in `PushDevice`.
4. `notify()` creates the in-app notification first, then calls
   `sendPushToUser()`.
5. Expo returns one ticket per accepted push. The ticket ID is stored briefly
   on the device row.
6. The scheduled maintenance endpoint calls `checkExpoPushReceipts()`. Expo
   receipts that report `DeviceNotRegistered` or `InvalidCredentials` disable
   the device row. Other receipt failures increment the failure counter.
7. A token refresh on the device registers the new token and disables the old
   token for that member.

The QR check-in route remains static per event. Push deep links open the
attendance screen with the event token, or the relevant in-app screen for
announcements, programs, notes, birthdays, directory, settings and admin
notices.

### Required server configuration

| Variable | Purpose |
|---|---|
| `EXPO_ACCESS_TOKEN` | Optional Expo push security token. Server-only. |
| `CRON_SECRET` | Protects `/api/cron/maintenance`, which checks receipts. |
| `WEB_PUSH_VAPID_PUBLIC_KEY` | Browser push public key. |
| `WEB_PUSH_VAPID_PRIVATE_KEY` | Browser push private key. Server-only. |
| `WEB_PUSH_VAPID_SUBJECT` | `mailto:` contact for Web Push. |

`EXPO_ACCESS_TOKEN` must never use a `NEXT_PUBLIC_` prefix and must never be
included in the mobile bundle. The mobile app only needs
`EXPO_PUBLIC_EAS_PROJECT_ID` and `EXPO_PUBLIC_API_URL`.

### Testing push on a device

Remote push does not work in Expo Go on current SDKs. Use a development or
preview build.

1. Install the preview build on a physical Android or iOS device.
2. Sign in and allow notifications.
3. Confirm a row appears in `PushDevice` with `kind = EXPO` and `enabled = true`.
4. Trigger a notification through the app, for example a unit application
   decision or a test announcement.
5. Confirm the in-app inbox row, the device notification and the deep link.
6. Wait for the maintenance run, then confirm successful tickets are cleared and
   invalid tokens are disabled.

To send a manual test through Expo, use the token stored in `PushDevice`:

```bash
curl -X POST https://exp.host/--/api/v2/push/send \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $EXPO_ACCESS_TOKEN" \
  -d '{
    "to": "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]",
    "title": "NIFES test",
    "body": "Push delivery is working.",
    "data": { "url": "/notifications" },
    "channelId": "default"
  }'
```

Omit the `Authorization` header when `EXPO_ACCESS_TOKEN` is not configured.

## Notification security

- Device registration uses the authenticated bearer token. A member cannot
  register a device under another member's account.
- Expo tokens are validated before storage.
- Push payloads never include Cloudinary, SMTP or Expo server credentials.
- Anonymous birthday notes keep the sender anonymous in the notification title
  and body.
- Device tokens are disabled when Expo reports them as unregistered or invalid.
- Web Push and native push share the same notification service, so permission
  and audience checks stay server-side.

## EAS authentication troubleshooting

`eas whoami` returning `bearer token is invalid` means the local Expo session
expired or was never completed. It is not a project configuration error. Fix it
with one of these paths:

```bash
cd apps/mobile
npx eas-cli login
# or, for CI and non-interactive shells:
export EXPO_TOKEN="<Expo access token>"
npx eas-cli whoami
```

Create the access token in the Expo dashboard under Account → Access tokens.
Never commit the token. `eas project:info` can still succeed with an invalid
session because it only reads the committed project ID.

If `eas whoami` succeeds but `eas project:info` returns
`Entity Not Authorized: AppEntity[...]`, the token is valid but its viewer has
no READ access to that EAS project. The viewer is often a robot account. Invite
the robot to the project or use an Expo token for an account that owns or can
access the project. This is separate from local login state.

## Local development

```bash
cd apps/mobile
cp .env.example .env.local
npm install
npx expo start
```

Use Expo Go for layout work. For native push, QR camera testing or a development
client:

```bash
npx expo run:android
npx expo run:ios
npx expo start --dev-client
```

`expo run:*` creates the native folders locally. They are gitignored. EAS builds
do not need committed native folders.

## Verification

Run these before opening a mobile pull request:

```bash
npx tsc --noEmit -p apps/mobile/tsconfig.json
npx expo config --type public
npx expo-doctor
```

CI runs the mobile typecheck and Expo config validation. These checks do not
prove that native push works; always test a preview build on a physical device
before a store release.

## Troubleshooting

| Symptom | Check |
|---|---|
| `EAS_PROJECT_ID_MISSING` in the app | Set `EXPO_PUBLIC_EAS_PROJECT_ID` in the EAS environment and rebuild. |
| Push permission denied | Enable notifications in the device settings, then use **Settings → Enable push**. |
| Token is rejected with `INVALID_EXPO_TOKEN` | Rebuild with the current Expo SDK and confirm the token starts with `ExpoPushToken[` or `ExponentPushToken[`. |
| Android push does not arrive | Confirm FCM credentials in the Expo dashboard and rebuild the app. |
| iOS push does not arrive | Confirm the APNs key and provisioning profile in EAS credentials, then rebuild. |
| Receipts stay pending | Expo receipts can take a few minutes. The maintenance job retries for up to 24 hours. |
| Deep link opens the inbox | The notification URL is not mapped yet. Add the route to `apps/mobile/src/push/PushProvider.tsx`. |
