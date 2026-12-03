# PICKUPLY Customer

Customer app (iOS / Android) — Expo SDK 58, Expo Router, NativeWind, Reanimated, TanStack Query,
Zustand, Socket.IO, i18next (French, English, Arabic/RTL).

## Run on your phone (Expo Go)

1. Start the API on your computer: `pnpm --filter @pickuply/api dev` (with demo data: `db:seed`).
2. Find your computer's LAN IP: `ipconfig` → "Adresse IPv4", e.g. `192.168.1.10`.
3. Create `apps/customer-mobile/.env` from `.env.example` and set
   `EXPO_PUBLIC_API_URL=http://192.168.1.10:3000` (native apps are not subject to CORS, so the API
   needs no change).
4. Allow port 3000 through the Windows firewall for private networks (first run asks automatically).
5. `pnpm --filter @pickuply/customer-mobile start`, then scan the QR code with **Expo Go**
   (phone and computer on the same Wi-Fi).

Android emulator: no `.env` needed (defaults to `http://10.0.2.2:3000`).
Demo account: `customer@pickuply.dev` / `Pickuply2026`.

Push notifications need a development build and an EAS project id (`EAS_PROJECT_ID`); in Expo Go
the in-app notification center still works.

## Structure

```
src/app/            Expo Router screens
  (tabs)/           Home, Search, Orders, Profile (+ floating cart bar)
  (auth)/           Login, register, forgot/reset password
  restaurant/[id]   Restaurant, branch picker, menu
  product/[id]      Customization sheet (modal)
  cart, checkout    Server-priced cart and idempotent checkout
  order/[id]        Live tracking + QR code
  t/[token]         Public tracking deep link (no account)
src/lib/            API client (token refresh), stores, queries, realtime, push
src/i18n/           fr (default), en, ar
src/components/     App-specific components (cards, tracker, cart bar…)
```

Shared UI lives in `packages/ui-native`; colors, type and motion come from `packages/design-tokens`.

## Commands

| Command                                                | Purpose                                |
| ------------------------------------------------------ | -------------------------------------- |
| `pnpm --filter @pickuply/customer-mobile start`        | Dev server (Expo Go / emulator)        |
| `pnpm --filter @pickuply/customer-mobile test`         | Unit and component tests (Jest)        |
| `pnpm --filter @pickuply/customer-mobile typecheck`    | TypeScript                             |
| `pnpm --filter @pickuply/customer-mobile export:check` | Full Android production bundle (Metro) |
| `maestro test apps/customer-mobile/.maestro`           | UI flows (needs Maestro + device)      |
