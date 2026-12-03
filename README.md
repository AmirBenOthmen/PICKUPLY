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

Docker is not required for local development.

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

### 4. Generate the Prisma client

```powershell
pnpm --filter @pickuply/api db:generate
```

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

Phase 0 — Project foundation.
