# CLAUDE.md — PICKUPLY project guidelines

PICKUPLY is a premium food ordering and pickup platform: a customer mobile app, a staff/kitchen
mobile app and an admin web dashboard, all served by one NestJS backend (modular monolith) on
PostgreSQL. It is a commercial product launching in Tunisia (TND; French, English, Arabic with RTL).

The user works on **Windows** and prefers exact **PowerShell** commands with step-by-step
instructions. Explain important decisions in clear, practical language; no unnecessary theory.

## Project structure

```
apps/customer-mobile    Expo + Expo Router (Phase 3)
apps/staff-mobile       Expo + Expo Router, tablet-friendly (Phase 4)
apps/admin-web          React + Vite + Tailwind + shadcn/ui (Phase 5)
backend/api             NestJS + Prisma 7 (schema in prisma/, config in prisma.config.ts)
packages/config         Shared tsconfig presets (tsconfig/*.json) and ESLint config (eslint/index.mjs)
packages/shared-types   Types shared by API and clients — never imports Prisma
packages/validation     Shared Zod schemas
packages/api-client     Typed HTTP + Socket.IO client
packages/design-tokens  Brand tokens (Phase 1)
infrastructure/scripts  Windows PowerShell helpers
docs/                   architecture/ (ADRs), database/, api/, product/
```

## Commands (from the repository root)

```powershell
pnpm install                                  # install everything
pnpm check                                    # format:check + lint + typecheck — run before every commit
pnpm lint | pnpm lint:fix                     # type-aware ESLint
pnpm format | pnpm format:check               # Prettier
pnpm typecheck                                # builds shared packages, then tsc in every package
pnpm test                                     # unit tests in every package (Vitest)
pnpm --filter @pickuply/api dev               # API with watch mode on http://localhost:3000 (docs: /docs)
pnpm --filter @pickuply/api test:e2e          # API e2e tests on the pickuply_test database
pnpm --filter @pickuply/customer-mobile start # Expo dev server (see apps/customer-mobile/README.md)
pnpm --filter @pickuply/customer-mobile export:check   # full Android Metro bundle (no device)
pnpm --filter @pickuply/admin-web dev         # dashboard on http://localhost:5173 (proxies the API)
pnpm --filter @pickuply/admin-web e2e         # Playwright (API running with demo data)
pnpm --filter @pickuply/api db:seed:reference # production-safe plans + cuisines
pnpm --filter @pickuply/api db:migrate        # also: db:generate, db:validate, db:check, db:deploy, db:seed, db:reset, db:studio
powershell -ExecutionPolicy Bypass -File .\infrastructure\scripts\setup-database.ps1   # one-time local DB + .env
```

## Technical decisions to respect

- **pnpm 10.34.9** is pinned via `packageManager`. Corepack 0.33 cannot run pnpm 11+.
  pnpm settings live in `pnpm-workspace.yaml` (not `.npmrc`).
- **`nodeLinker: hoisted`** — required for reliable React Native / Metro resolution.
- **Install scripts are blocked** by pnpm 10. Only packages in `onlyBuiltDependencies`
  (`pnpm-workspace.yaml`) may run them. Add a package there only when it really needs a build step.
- **TypeScript ~6.0.3 everywhere.** TypeScript 7 is not supported by typescript-eslint yet, and
  Expo SDK 58 / NestJS CLI expect 6.0. TS 6 defaults `types` to `[]` — list needed types explicitly.
- **Prisma 7.10.1** (not the 8.0 release candidates): `prisma-client` generator with output in
  `backend/api/src/generated/prisma` (git-ignored, regenerate with `db:generate`), connection URL in
  `prisma.config.ts` (not in `schema.prisma`), runtime connection through `@prisma/adapter-pg`.
- **`backend/api` is ESM** (NestJS 12 is ESM-only): relative imports end in `.js`, built with
  `tsc` (the Nest CLI requires Node ≥ 24.15; the machine has 24.4). Dev mode = `tsc --watch` +
  `node --watch`. Tests use **Vitest** (Nest 12 default) + Supertest; e2e tests need PostgreSQL.
- **Shared packages** `@pickuply/shared-types` and `@pickuply/validation` are compiled to `dist/`
  (`pnpm build:packages`, run automatically after `pnpm install`). `@pickuply/design-tokens` is
  consumed as TypeScript source by bundlers only.
- **Validation** uses the shared Zod schemas through `ZodPipe` (nestjs-zod does not support Nest 12).
  Swagger bodies are generated from the same schemas (`ApiZodBody`).
- **Mobile apps**: Expo SDK 58, NativeWind 4 (Tailwind 3), shared components in
  `packages/ui-native`. React is pinned to 19.3.0 for the whole workspace (pnpm `overrides`);
  never let a second React copy appear (tests guard it). Install Expo modules with
  `npx expo install` from the app folder so versions match the SDK.
- **Demo accounts** (seed): `admin@`, `owner@`, `manager@`, `staff@`, `cashier@`, `cook@`, `customer@pickuply.dev`,
  password `Pickuply2026` — development only.
- **Docker policy: production deployment only.** Local development never uses Docker: it runs
  on the native PostgreSQL 19 Windows service on port 5432 (role `pickuply`, database
  `pickuply_dev`) and Node.js directly. Docker exists only for the production images and Compose
  stack in `infrastructure/docker`, built and smoke-tested in CI (D-005, D-050). Never add a
  package script, local helper script or README step that requires Docker, and never suggest
  Docker as a local-development workaround.
- **Line endings:** LF everywhere via `.gitattributes`, except `*.ps1/*.cmd/*.bat` (CRLF).
  PowerShell scripts must stay **ASCII-only** (Windows PowerShell 5.1 misreads UTF-8 without BOM).
- **Env files:** each runnable app owns its `.env.example` (placeholders only). `.env` is never
  committed and never printed. Generate secrets locally; never ask the user to paste secrets in chat.

## Architecture rules

- Modular monolith: one NestJS module per business domain (auth, users, restaurants, branches,
  employees, menus, products, orders, payments, promotions, qr, notifications, reviews, loyalty,
  analytics, subscriptions, audit). Controllers handle HTTP only; business logic lives in services;
  DTOs validate every input; guards enforce authentication and authorization.
- Multi-tenant isolation is enforced on the backend for every query (restaurant, branch, customer
  scope). Never rely on frontend restrictions.
- Never trust client-supplied prices, order statuses or IDs as authorization. QR tokens are secure
  random values validated server-side; pickup validation must be idempotent.
- PostgreSQL is the source of truth. Redis is optional (cache, rate limiting, Socket.IO scaling).

## Development rules

1. Build real, working features — no static screens pretending to be functional.
2. Connect UI to real backend APIs once they exist; no fake API responses in production flows.
3. No fake production data; seed the development database with realistic demo data when needed.
4. Keep components reusable and business logic separate from presentation.
5. Use TypeScript properly; avoid `any` unless absolutely justified.
6. Handle loading, empty, success and error states.
7. Validate forms on both frontend and backend.
8. Add tests for important business logic.
9. Keep dependencies compatible (check peer dependencies before upgrading majors).
10. Document important architectural decisions (ADRs in `docs/architecture/`).
11. Keep the interface visually consistent; never sacrifice usability for animation; respect reduced motion.
12. Check performance on mobile devices; verify every important user journey.
13. No unfinished buttons or dead navigation.
14. Do not claim a feature is complete until it has been tested.
15. When something is not configured, explain exactly what is missing and the next action.
16. Do not install software, create external accounts, configure paid services or expose credentials
    without asking first.
17. Commit every logical change (see Git workflow); never leave work uncommitted.

## Git workflow (mandatory)

### Branches

- `main`: stable, production-ready. **Never commit directly.**
- `develop`: integration. **Never commit directly**; it only receives merges of validated branches.
- One branch per phase, created from `develop`:

| Phase              | Branch                    |
| ------------------ | ------------------------- |
| 0 Foundation       | `feature/foundation`      |
| 1 Design system    | `feature/design-system`   |
| 2 Backend          | `feature/backend`         |
| 3 Customer app     | `feature/customer-mobile` |
| 4 Staff app        | `feature/staff-mobile`    |
| 5 Admin dashboard  | `feature/admin-dashboard` |
| 6 Integration & QA | `feature/integration`     |
| 7 Production prep  | `chore/production`        |

- Bug fixes outside a phase: `fix/<short-description>` from `develop`.
- Large sub-features: `feature/<phase>-<topic>` from the phase branch, merged back into it.

### Commits

Conventional Commits, English, imperative mood: `feat|fix|refactor|test|docs|chore|style(scope): ...`
and `ci: ...`. Scopes: `api`, `db`, `customer`, `staff`, `admin`, `design`, `shared`, `infra`, `repo`.
One commit = one logical change; small and frequent.

### Session start

```bash
git status
git branch --show-current
git log --oneline -5
```

If there is uncommitted work you did not create, stop and ask before touching it.
Then read `docs/PROGRESS.md` to know where to resume.

### Phase start

```bash
git switch develop
git switch -c feature/<phase-name>     # or: git switch feature/<phase-name> if it exists
```

### After each logical unit of work

1. Run `pnpm check` (and relevant tests); fix failures before committing.
2. `git status` and `git diff` — review the changes.
3. `git add <explicit paths>` (`git add -A` only after reviewing `git status`).
4. `git diff --staged --name-only` — verify no `.env` or secret is staged.
5. `git commit -m "type(scope): description"`.

### Session / step end

```bash
git status                       # must be clean
git log --oneline develop..HEAD
```

Unfinished work is committed anyway: `chore(wip): <what is in progress>`.

### Phase end (autonomous mode — approved by the user)

At the end of each phase, without waiting for validation:

1. Run `pnpm check` and all tests (`pnpm test`); fix every failure.
2. Update `docs/PROGRESS.md` and commit it.
3. Merge and push (pushes of phase branches and `develop` are pre-approved):

```bash
git switch develop
git merge --no-ff feature/<phase-name> -m "merge: feature/<phase-name> into develop"
git push -u origin feature/<phase-name>
git push origin develop
```

4. Check the GitHub Actions run for `develop`. If CI fails, fix it on the phase branch, merge and
   push again **before** starting the next phase.

Phases 1 to 7 are worked through in order, each on its own branch (table above).

### Release — only when the user explicitly asks

```bash
git switch main
git merge --no-ff develop -m "release: vX.Y.Z"
git tag -a vX.Y.Z -m "PICKUPLY vX.Y.Z"
git push origin main --tags
```

### Still forbidden without asking the user

- Pushing or merging to `main`.
- `git push --force`, `git reset --hard`, `git clean`, deleting branches or tags, `git rebase` on
  pushed branches, rewriting pushed history.
- Changing the Git configuration.
- Installing global software, creating external accounts, paid services.
- Committing secrets or `.env` files.

### Rules

1. Inspect `git status` before modifying existing work; never overwrite files without inspecting them.
2. Never commit directly on `main` or `develop` (only `--no-ff` merges land on `develop`).
3. Run checks and review the diff before every commit. Small Conventional Commits; never leave work
   uncommitted.
4. Never commit secrets, `.env` files, `node_modules`, build outputs or local databases.
5. If a commit fails (hook, error), fix the cause; never use `--no-verify`.

## Autonomy rules

- **Never ask the user for passwords.** Anything that needs credentials or an external account
  (Expo push, payment provider, app stores, email/SMS) is implemented behind configuration with
  `.env.example` placeholders, disabled when unconfigured, and work continues.
- **When blocked**, choose the most reasonable option, record it in
  `docs/architecture/decisions.md`, and continue.
- **`docs/PROGRESS.md`** (done / in progress / remaining / blocked) is updated and committed after
  each phase so a new session can resume exactly where the last one stopped. Read it at session start.
- **Session end:** everything committed and pushed; `PROGRESS.md` states the next action.
- **Final deliverable:** a report covering what works, how to run each app, test results, and the
  list of things that need the user's action.
