# PICKUPLY Staff

Kitchen and counter app for restaurant teams — phones and tablets, any orientation, light or
dark (dark by default for kitchens). Expo SDK 58, shared components from `packages/ui-native`.

## Features

- Sign in with a staff account; invited employees set their password with the emailed code.
- Branch picker (only branches the user is assigned to — enforced by the API).
- **Kitchen board**: four-column Kanban on tablets (New · Accepted · Preparing · Ready), tabs on
  phones. Live updates over Socket.IO with REST resync on reconnect and a 30 s polling safety net.
  New orders trigger a banner, a chime and a haptic. Elapsed timers turn amber/red when an order
  runs past its estimate. One large action per ticket; optimistic updates with version checks.
- **QR scan** pickup validation (expo-camera) with full-screen success/error feedback; manual
  hand-over by order number as a fallback.
- **Menu availability**: mark products sold out for this branch.
- **Today**: orders, completed, cancelled, average preparation time, revenue, orders per hour.
- Screen stays awake while the app is open.

## Run

Same setup as the customer app (see `apps/customer-mobile/README.md`): run
`infrastructure\scripts\start-dev.ps1`, start the API, then
`pnpm --filter @pickuply/staff-mobile start:lan` and scan the QR code with Expo Go.

Demo accounts (password `Pickuply2026`, Dar El Lablabi — Lafayette, with live orders):
`staff@pickuply.dev` (till + kitchen), `cashier@pickuply.dev` (till only: Till, Orders read-only with
hand-over, Today) and `cook@pickuply.dev` (kitchen only: Kitchen, Menu availability). See D-070.
Managers/owners can use `manager@` / `owner@pickuply.dev` to see every branch.

## Commands

`start:lan` (Expo Go) · `start` (development build) · `test` · `typecheck` · `export:check` (full Android bundle) ·
`maestro test apps/staff-mobile/.maestro` (needs Maestro + device).
