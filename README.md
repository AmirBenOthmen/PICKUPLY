# PICKUPLY

Premium food ordering and pickup management platform — discover restaurants, order ahead, follow
preparation live, and pick up with a QR code.

| Application            | Users                               | Stack                                 |
| ---------------------- | ----------------------------------- | ------------------------------------- |
| `apps/customer-mobile` | Customers (iOS / Android)           | React Native, Expo, Expo Router       |
| `apps/staff-mobile`    | Restaurant staff, kitchen (tablets) | React Native, Expo, Expo Router       |
| `apps/admin-web`       | Owners, managers, platform admins   | React, Vite, Tailwind CSS, shadcn/ui  |
| `backend/api`          | All clients                         | NestJS, PostgreSQL, Prisma, Socket.IO |

## Repository structure

```
PICKUPLY/
├── apps/                    # Client applications
│   ├── customer-mobile/
│   ├── staff-mobile/
│   └── admin-web/
├── backend/
│   └── api/                 # NestJS modular monolith + Prisma (prisma/, prisma.config.ts)
├── packages/                # Shared workspace packages (@pickuply/*)
│   ├── config/              # Shared TypeScript presets and ESLint config
│   ├── shared-types/        # Types shared by API and clients
│   ├── validation/          # Shared Zod schemas
│   ├── api-client/          # Typed HTTP + Socket.IO client
│   └── design-tokens/       # Colors, typography, spacing, motion
├── infrastructure/scripts/  # Windows helper scripts
├── docs/                    # Architecture, database, API, product docs
└── .github/workflows/       # CI
```

## Prerequisites (Windows)

| Tool       | Version          | Check                   |
| ---------- | ---------------- | ----------------------- |
| Node.js    | 22.12+ (24 LTS)  | `node --version`        |
| pnpm       | 10.34.9 (pinned) | `pnpm --version`        |
| Git        | 2.40+            | `git --version`         |
| PostgreSQL | 15+ (native)     | Windows service running |

### Docker policy

Docker is used **for production deployment only** (`infrastructure/docker`, see
[docs/deployment](docs/deployment/README.md)). Local development never uses Docker: the API runs
on Node.js against the native PostgreSQL Windows service, and the apps run with Vite and Expo.
No local script or setup step requires Docker.

## Local setup (PowerShell)

### 1. Enable pnpm

pnpm is provided by Corepack (bundled with Node.js). This variant does not need Administrator rights:

```powershell
corepack enable --install-directory "$env:APPDATA\npm" pnpm
pnpm --version   # 10.34.9 inside this repository
```

### 2. Install dependencies

```powershell
cd C:\Users\<you>\Desktop\PICKUPLY
pnpm install
```

### 3. Database setup

Creates the `pickuply` role (random password) and the `pickuply_dev` database on the local
PostgreSQL server, then writes `backend\api\.env` with the connection URL and generated JWT secrets.
You are asked once for the `postgres` superuser password.

```powershell
powershell -ExecutionPolicy Bypass -File .\infrastructure\scripts\setup-database.ps1
pnpm --filter @pickuply/api db:check
```

`db:check` must report that it connected to `pickuply_dev`.
To regenerate the password and secrets later, add `-Force` to the setup command.

### 4. Create the schema and demo data

```powershell
pnpm --filter @pickuply/api db:migrate      # apply migrations (also generates the Prisma client)
pnpm --filter @pickuply/api db:seed         # Tunisian demo restaurants, orders and accounts
```

`db:seed` is **idempotent and non-destructive**: rerun it whenever you want to restore the demo
data (accounts and passwords, restaurants, menus, team, promo codes) and get fresh live orders on
the demo kitchen board. Nothing is dropped: missing demo rows are created, changed ones are reset,
orders still in progress at the demo kitchen are cancelled, the order history is generated once.
It refuses to run without its `--demo` flag (added by the script), with `NODE_ENV=production` or on
a non-local database; the API also rejects demo-account sign-ins in production.

Demo accounts (development only), password `Pickuply2026`:
`admin@pickuply.dev` (platform admin), `owner@pickuply.dev`, `manager@pickuply.dev`,
`staff@pickuply.dev`, `customer@pickuply.dev`.

### 5. Run the API

```powershell
pnpm --filter @pickuply/api dev
```

API on http://localhost:3000, interactive docs on http://localhost:3000/docs.
See [docs/api](docs/api/README.md) for conventions, endpoints and realtime events.

## Commands

Run from the repository root:

| Command             | Purpose                                                 |
| ------------------- | ------------------------------------------------------- |
| `pnpm install`      | Install all workspace dependencies                      |
| `pnpm lint`         | ESLint (type-aware) on the whole repository             |
| `pnpm lint:fix`     | ESLint with auto-fix                                    |
| `pnpm format`       | Format everything with Prettier                         |
| `pnpm format:check` | Verify formatting                                       |
| `pnpm typecheck`    | TypeScript check in every package                       |
| `pnpm check`        | format:check + lint + typecheck (run before committing) |
| `pnpm test`         | Unit tests in every package                             |

Database (`pnpm --filter @pickuply/api <script>`):

| Script        | Purpose                                    |
| ------------- | ------------------------------------------ |
| `db:validate` | Validate `schema.prisma`                   |
| `db:generate` | Generate the Prisma client                 |
| `db:check`    | Check the connection and migration status  |
| `db:migrate`  | Create and apply a migration (development) |
| `db:deploy`   | Apply pending migrations (CI / production) |
| `db:studio`   | Open Prisma Studio                         |

## Environment variables

Each runnable app owns a `.env.example` with placeholders only (`backend/api/.env.example` today).
Copy it to `.env` in the same folder. `.env` files are git-ignored and must never be committed.

## Git workflow

`main` (stable) ← `develop` (integration) ← `feature/*` branches, Conventional Commits.
See [CLAUDE.md](./CLAUDE.md) for the complete rules.

## Status

See [docs/PROGRESS.md](docs/PROGRESS.md).
