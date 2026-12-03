# Device testing

How to run the mobile apps on a phone, tablet or emulator. Step-by-step checklist (French):
[manual-test-plan.md](manual-test-plan.md).

## Quick start (Windows, same Wi-Fi as the phone)

```powershell
powershell -ExecutionPolicy Bypass -File .\infrastructure\scripts\start-dev.ps1   # add -Launch to open every app
pnpm --filter @pickuply/api dev
pnpm --filter @pickuply/customer-mobile start:lan    # scan with Expo Go
pnpm --filter @pickuply/staff-mobile start:lan
```

`start-dev.ps1` detects the PC's Wi-Fi/Ethernet IPv4 address, writes `EXPO_PUBLIC_API_URL` into
`apps/*/.env` and sets `HOST`, `PUBLIC_API_URL` and `PUBLIC_TRACKING_BASE_URL` in
`backend/api/.env` (secrets are left untouched; every `.env` is git-ignored). Rerun it when the
PC's address changes.

The API listens on `0.0.0.0` (`HOST`). Native apps send no `Origin` header, so CORS does not
apply to them; in development the API also accepts Expo web/Metro origins (`:8081`, `:19006`) from
`localhost` and private network addresses (`backend/api/src/config/cors.ts`). Production accepts
only the https origins of `CORS_ORIGINS`.

## Expo Go compatibility

Every native module used by both apps ships with Expo Go SDK 58: expo-camera, expo-audio,
expo-keep-awake, expo-haptics, expo-location, expo-notifications (local only), expo-secure-store,
expo-image, react-native-reanimated/worklets, gesture-handler, screens, safe-area-context, svg,
async-storage. No custom native code.

Verified on 2026-12-03 on the Android emulator of this PC (AVD `Flutter_Pixel`, Android 15 / API 35,
Expo Go 58.0.6): both apps bundle and start in Expo Go; the customer app loads restaurants and
offers from the API through the PC's LAN address; the staff app shows its sign-in screen.

Limits of Expo Go:

| Feature                    | Expo Go                                           | Development build            |
| -------------------------- | ------------------------------------------------- | ---------------------------- |
| Remote push notifications  | Not available on Android (SDK 53+); skipped       | Yes (needs `EAS_PROJECT_ID`) |
| In-app notifications, live | Yes                                               | Yes                          |
| App id / deep links        | `exp://` links, Expo Go's own app id              | `pickuply://`, real app ids  |
| Maestro flows (`appId`)    | No (flows target `tn.pickuply.customer`/`.staff`) | Yes                          |

`expo-dev-client` is installed, so plain `expo start` targets a development build: use the
`start:go` / `start:lan` scripts for Expo Go.

### Development build (push notifications, Maestro)

Needs a free Expo account (owner action) — then, from an app folder:

```powershell
npx eas-cli login
npx eas-cli build --profile development --platform android   # installable APK, built in the cloud
pnpm --filter @pickuply/customer-mobile start                # dev server for the development build
```

## Android emulator and Maestro (not installed by this project)

The Android SDK and an emulator already exist on this PC (`%LOCALAPPDATA%\Android\Sdk`, AVD
`Flutter_Pixel`). To start it: `& "$env:LOCALAPPDATA\Android\Sdk\emulator\emulator.exe" -avd Flutter_Pixel`,
then press `a` in the Expo terminal (or `start:go --android`). The emulator reaches the PC through
its LAN address, or `http://10.0.2.2:3000`.

If no emulator is installed: install **Android Studio** (https://developer.android.com/studio),
open _Device Manager_, create a Pixel device with a recent system image, start it.

The Maestro UI flows (`apps/*/.maestro`) need the **Maestro CLI** (not installed — global tool):
see https://docs.maestro.dev/getting-started/installing-maestro (Windows: install via WSL or the
documented PowerShell method; needs Java 17+). Then, with a development build installed on the
emulator: `maestro test apps/customer-mobile/.maestro` and `maestro test apps/staff-mobile/.maestro`.
