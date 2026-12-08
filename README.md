# PICKUPLY

[![CI](https://github.com/AmirBenOthmen/PICKUPLY/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/AmirBenOthmen/PICKUPLY/actions/workflows/ci.yml)
![Platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android%20%7C%20Web-0F172A)
![Languages](<https://img.shields.io/badge/languages-FR%20%7C%20EN%20%7C%20AR%20(RTL)-FF6B35>)
![License](https://img.shields.io/badge/license-All%20rights%20reserved-lightgrey)

**Order ahead, skip the line.** PICKUPLY is a food ordering and pickup platform built for Tunisia.
Customers order from nearby restaurants, follow the preparation live and collect their meal with a
QR code. Kitchens get a real-time order board, and owners get a dashboard for menus, teams,
promotions and analytics. Prices are in Tunisian dinars (3 decimals), in French, English and Arabic
(right-to-left).

<p align="center">
  <img src="docs/screenshots/customer-home-fr.png" width="200" alt="Customer app — home" />
  <img src="docs/screenshots/customer-tracking-fr.png" width="200" alt="Customer app — live tracking with QR code" />
  <img src="docs/screenshots/staff-board-preparing-fr.png" width="200" alt="Staff app — kitchen board" />
  <img src="docs/screenshots/customer-home-ar.png" width="200" alt="Customer app in Arabic (RTL)" />
</p>

<p align="center">
  <img src="docs/screenshots/dashboard-overview-fr-light.png" width="820" alt="Admin dashboard — overview" />
</p>

> Every screenshot is a capture of the real apps running against the real API and demo data:
> the dashboard is captured with Playwright, the mobile apps run in Expo Go on an Android emulator.
> See [all screenshots](#screenshots).

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Run it locally on Windows](#run-it-locally-on-windows)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Screenshots](#screenshots)
- [Documentation](#documentation)
- [Roadmap](#roadmap)
- [License](#license)

## Features

### Customer app (iOS / Android, Expo)

- Discovery: nearby restaurants, cuisines, search by dish, open-now filter, offers.
- Dish customization: sizes, extras with min/max rules, notes. Prices always come from the server.
- Cart with promo codes, idempotent checkout (a retry never creates a second order).
- Live tracking: realtime status, ready-time estimate and a QR code for pickup.
- Order history with reorder and reviews, loyalty points, favorites, notification center.
- French / English / Arabic (RTL), light and dark themes, reduced-motion aware animations.

### Staff app (tablets and phones, Expo)

- Kitchen board: columns on tablets, tabs on phones, live timers with late alerts.
- New-order chime, vibration and banner. Status changes are version-checked against concurrent edits.
- Counter pickup by QR scan or order number; a second pickup is always refused.
- Sold-out toggles per branch, today's stats, keep-awake, offline banner with automatic reconnect.

### Admin dashboard (web, React)

- Owners and managers:
  - live overview (KPIs vs the previous period, revenue and order charts, best sellers)
  - order table and detail
  - menu editor with photos, variants and option groups
  - analytics with CSV export
  - promotions, team invitations and roles, branches with opening hours, subscription
- Platform admins: restaurant approval, plan changes, users, audit log.
- Full Arabic RTL: mirrored layout, sidebar on the right, mirrored chart axes. The language is saved
  per user account.

### Backend (NestJS + PostgreSQL)

- Security:
  - authentication with rotating refresh tokens and reuse detection
  - role-based permissions with strict multi-tenant isolation
- Orders:
  - server-side pricing and promotions; an order state machine with optimistic locking
  - HMAC-signed QR tracking tokens; pickup is idempotent
  - prep-time estimates computed from the kitchen queue and past orders
- Realtime updates over Socket.IO, plus a public tracking page that works in any browser without
  the app.
- Errors use stable codes (for example `PROMO_EXPIRED`, `INVALID_TRANSITION`) that every client
  translates. Raw server messages are never shown to users.

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    C["Customer app<br/>Expo · React Native"]
    S["Staff app<br/>Expo · React Native"]
    A["Admin dashboard<br/>React · Vite"]
    W["Public tracking page<br/>any browser (QR)"]
  end
  subgraph Shared["Shared packages"]
    T["@pickuply/shared-types<br/>contracts · error codes"]
    V["@pickuply/validation<br/>Zod schemas · fr/en/ar messages"]
    K["@pickuply/api-client<br/>HTTP · token refresh · error messages"]
    D["@pickuply/design-tokens<br/>@pickuply/ui-native"]
  end
  subgraph API["NestJS modular monolith"]
    R["REST /v1<br/>auth · catalog · orders · menus · teams<br/>promotions · analytics · admin"]
    IO["Socket.IO<br/>order events"]
  end
  DB[("PostgreSQL<br/>Prisma 7")]
  C & S & A --> K --> R
  C & S & A -. realtime .-> IO
  W --> R
  R & IO --> DB
  C & S & A --- V & T & D
  R --- V & T
```

- **One modular-monolith backend:** one NestJS module per business domain, and PostgreSQL is the
  source of truth.
- **Server-side business rules:** prices, statuses and permissions are always decided by the server.
  Clients validate with the same Zod schemas for instant feedback.
- **Decisions:** about 65 recorded decisions in [docs/architecture/decisions.md](docs/architecture/decisions.md).

## Tech stack

| Layer   | Technologies                                                                                                     |
| ------- | ---------------------------------------------------------------------------------------------------------------- |
| Mobile  | Expo SDK 58, React Native 0.88, Expo Router, NativeWind 4, Reanimated 4, TanStack Query, Zustand, i18next        |
| Web     | React 19, Vite 8, Tailwind CSS 4, shadcn/ui (Radix), React Router, Recharts, react-hook-form                     |
| Backend | Node.js 24, NestJS 12 (ESM), Prisma 7 + PostgreSQL, Socket.IO, Zod, Helmet, throttling, nodemailer               |
| Quality | TypeScript 6 (strict), ESLint 10 type-aware, Prettier, Vitest, Jest (jest-expo), Supertest, Playwright, axe-core |
| Tooling | pnpm 10 workspaces, GitHub Actions, EAS build profiles, Docker images for production only                        |

## Run it locally on Windows

Local development uses **no Docker**: Node.js and the native PostgreSQL Windows service.
Docker is reserved for production deployment ([docs/deployment](docs/deployment/README.md)).

### Prerequisites

| Tool       | Version          | Check                   |
| ---------- | ---------------- | ----------------------- |
| Node.js    | 24 LTS (≥ 24.15) | `node --version`        |
| pnpm       | 10.34.9 (pinned) | `pnpm --version`        |
| Git        | 2.40+            | `git --version`         |
| PostgreSQL | 15+ (native)     | Windows service running |

### 1. Install

```powershell
corepack enable --install-directory "$env:APPDATA\npm" pnpm   # no admin rights needed
cd C:\Users\<you>\Desktop\PICKUPLY
pnpm install
```

### 2. Database

The setup script creates the `pickuply` role (random password) and the `pickuply_dev` database, then
writes `backend\api\.env` with the connection URL and generated secrets. It asks once for the
`postgres` superuser password.

```powershell
powershell -ExecutionPolicy Bypass -File .\infrastructure\scripts\setup-database.ps1
pnpm --filter @pickuply/api db:check      # must report a connection to pickuply_dev
pnpm --filter @pickuply/api db:migrate    # schema (also generates the Prisma client)
pnpm --filter @pickuply/api db:seed       # Tunisian demo data — safe to rerun
```

**Demo data:**

- **Accounts:** `admin@`, `owner@`, `manager@`, `staff@`, `cashier@`, `cook@` and `customer@pickuply.dev`, password
  `Pickuply2026`. They exist in development only.
- **`db:seed` is idempotent and non-destructive.** Rerun it at any time to restore the demo
  accounts, menus, team and promo codes, and to get fresh live orders on the demo kitchen board.
  Nothing is dropped:
  - missing demo rows are created and changed ones are reset
  - orders still in progress at the demo kitchen are cancelled
  - the order history is generated only once
- **Safety guards:**
  - the seed refuses to run without its `--demo` flag (added by the script)
  - it refuses `NODE_ENV=production` and any non-local database
  - in production, the API rejects sign-ins from demo accounts

### 3. Start the apps

```powershell
pnpm --filter @pickuply/api dev            # API     → http://localhost:3000 (docs: /docs)
pnpm --filter @pickuply/admin-web dev      # dashboard → http://localhost:5173
```

### 4. Test on your phone (Expo Go, same Wi-Fi)

```powershell
powershell -ExecutionPolicy Bypass -File .\infrastructure\scripts\start-dev.ps1   # LAN IP → .env files
pnpm --filter @pickuply/customer-mobile start:lan    # scan the QR code with Expo Go
pnpm --filter @pickuply/staff-mobile start:lan
```

- **Full checklist (in French):** [docs/testing/manual-test-plan.md](docs/testing/manual-test-plan.md).
- **Expo Go limits and the development build:** [docs/testing/device-testing.md](docs/testing/device-testing.md).

## Testing

```powershell
pnpm check                                    # Prettier + type-aware ESLint + TypeScript
pnpm test                                     # unit tests in every package
pnpm --filter @pickuply/api test:e2e          # API end-to-end tests on PostgreSQL (pickuply_test)
pnpm --filter @pickuply/admin-web e2e         # Playwright: desktop + mobile, FR + AR, axe audits
pnpm --filter @pickuply/customer-mobile export:check   # full Android production bundle
```

| Suite                                                                                      | Tests |
| ------------------------------------------------------------------------------------------ | ----- |
| Unit: API, shared packages, design tokens, dashboard, both mobile apps                     | 194   |
| API end-to-end against a real PostgreSQL database                                          | 25    |
| Playwright on desktop and mobile viewports, French and Arabic, with WCAG 2.2 AA axe audits | 51    |

The unit tests guard, among other things:

- translation completeness in all three apps (every key, placeholder and Arabic plural form)
- the error-code mapping
- WCAG contrast of every design-token pair
- the order state machine and pricing rules

[GitHub Actions](.github/workflows/ci.yml) runs on every branch:

- quality checks
- API end-to-end tests
- Playwright against a seeded API
- a build and smoke test of the production Docker images

## Project structure

```
PICKUPLY/
├── apps/
│   ├── customer-mobile/       Expo + Expo Router — customer app
│   ├── staff-mobile/          Expo + Expo Router — kitchen & counter app (tablet friendly)
│   └── admin-web/             React + Vite + Tailwind + shadcn/ui — dashboard (e2e/ = Playwright)
├── backend/api/               NestJS modular monolith, Prisma schema/migrations/seed, e2e tests
├── packages/
│   ├── shared-types/          API contracts, enums, order flow, error codes
│   ├── validation/            Zod schemas + localized validation messages
│   ├── api-client/            typed HTTP client, token refresh, translated error messages
│   ├── design-tokens/         colors, typography, motion, CSS variables, brand assets
│   ├── ui-native/             shared React Native components
│   └── config/                TypeScript and ESLint presets
├── infrastructure/
│   ├── scripts/               Windows helpers: database setup, phone testing, backups
│   └── docker/                production images + Compose stack (deployment only)
└── docs/                      architecture decisions, API, deployment, security, testing, screenshots
```

## Screenshots

**Admin dashboard** — French and Arabic (RTL), light and dark:

| Français                                                               | العربية                                                                |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ![Overview FR light](docs/screenshots/dashboard-overview-fr-light.png) | ![Overview AR light](docs/screenshots/dashboard-overview-ar-light.png) |
| ![Overview FR dark](docs/screenshots/dashboard-overview-fr-dark.png)   | ![Overview AR dark](docs/screenshots/dashboard-overview-ar-dark.png)   |

| Orders                                                    | Menu editor                                           | Analytics                                                       |
| --------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------- |
| ![Orders](docs/screenshots/dashboard-orders-fr-light.png) | ![Menu](docs/screenshots/dashboard-menu-fr-light.png) | ![Analytics](docs/screenshots/dashboard-analytics-fr-light.png) |

**Customer app** — a real order with the `LABLABI2` promo code, live tracking, and Arabic:

| Home                                           | Restaurant                                                 | Dish options                                      | Cart + promo                                   | Live tracking                                          | العربية                                          |
| ---------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------ |
| ![Home](docs/screenshots/customer-home-fr.png) | ![Restaurant](docs/screenshots/customer-restaurant-fr.png) | ![Dish](docs/screenshots/customer-product-fr.png) | ![Cart](docs/screenshots/customer-cart-fr.png) | ![Tracking](docs/screenshots/customer-tracking-fr.png) | ![Arabic](docs/screenshots/customer-home-ar.png) |

**Staff app** — the same order on the kitchen board, then picked up at the counter:

| New orders                                      | In preparation                                              | Pickup                                          |
| ----------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------- |
| ![New](docs/screenshots/staff-board-new-fr.png) | ![Preparing](docs/screenshots/staff-board-preparing-fr.png) | ![Pickup](docs/screenshots/staff-pickup-fr.png) |

**Regenerating the screenshots:**

- **Dashboard:** `$env:SHOWCASE='1'; pnpm --filter @pickuply/admin-web exec playwright test e2e/showcase.spec.ts --project=desktop`
- **Mobile apps:** captured from the Android emulator. See [docs/testing/device-testing.md](docs/testing/device-testing.md).

## Documentation

| Topic                                     | Where                                                               |
| ----------------------------------------- | ------------------------------------------------------------------- |
| Architecture decisions (ADR log)          | [docs/architecture/decisions.md](docs/architecture/decisions.md)    |
| API conventions, endpoints, error codes   | [docs/api/README.md](docs/api/README.md) · live OpenAPI at `/docs`  |
| Design system                             | [docs/product/design-system.md](docs/product/design-system.md)      |
| Device testing / manual test plan (FR)    | [docs/testing](docs/testing/device-testing.md)                      |
| Production deployment (Docker, Caddy)     | [docs/deployment/README.md](docs/deployment/README.md)              |
| Free demo (Vercel + Render + Neon)        | [docs/deployment/free-demo.md](docs/deployment/free-demo.md)        |
| Security review                           | [docs/security/review.md](docs/security/review.md)                  |
| Progress and next steps                   | [docs/PROGRESS.md](docs/PROGRESS.md) · [CHANGELOG.md](CHANGELOG.md) |
| Contribution rules (Git workflow, checks) | [CLAUDE.md](CLAUDE.md)                                              |

Each runnable app has its own `.env.example`, which contains placeholders only. Real `.env` files
are git-ignored and never committed.

## Roadmap

- [x] Customer, staff and admin apps on one API, with realtime tracking and QR pickup
- [x] French / English / Arabic (RTL) everywhere, with translated validation and error messages
- [x] Production images, CI, security review, and a rerunnable demo seed
- [ ] Online card payments (local payment provider), once a provider is chosen
- [ ] Push notifications in production builds (EAS project and store accounts)
- [ ] S3-compatible image storage and Redis, for running several API instances
- [ ] Restaurant photo shoots and pilot restaurants in Tunis
- [ ] Store releases (App Store / Google Play) and the public launch

## License

**All rights reserved.** © PICKUPLY. This repository and its contents are proprietary. No license is
granted to use, copy, modify or distribute them without prior written permission from the owner.
