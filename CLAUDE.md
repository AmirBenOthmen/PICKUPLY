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
pnpm typecheck                                # tsc in every package that defines "typecheck"
pnpm --filter @pickuply/api db:validate       # also: db:generate, db:check, db:migrate, db:deploy, db:studio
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
- **`backend/api` compiles to CommonJS** (NestJS). Do not use `import.meta` there.
- **No Docker.** Local development uses the native PostgreSQL 19 Windows service on port 5432
  (role `pickuply`, database `pickuply_dev`). Do not add Docker files unless the user asks.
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

### Phase end — only after the user validates the phase

```bash
git switch develop
git merge --no-ff feature/<phase-name> -m "merge: feature/<phase-name> into develop"
git log --oneline --graph -15
```

### Push — only with the user's explicit approval, each time

```bash
git push -u origin feature/<phase-name>
git push origin develop
```

### Release — only when the user explicitly asks

```bash
git switch main
git merge --no-ff develop -m "release: vX.Y.Z"
git tag -a vX.Y.Z -m "PICKUPLY vX.Y.Z"
git push origin main --tags      # only with approval
```

### Rules

1. Inspect `git status` before modifying existing work; never overwrite files without inspecting them.
2. Never commit directly on `main` or `develop`.
3. Run checks and review the diff before every commit.
4. Never commit secrets, `.env` files, `node_modules`, build outputs or local databases.
5. Never change the Git user name/email configuration.
6. Never push without explicit approval.
7. Never run destructive commands without explicit approval: `git reset --hard`, `git clean -fd`,
   `git push --force`, `git rebase` on pushed branches, `git branch -D`, deleting tags.
8. Never rewrite pushed history.
9. If a commit fails (hook, error), fix the cause; never use `--no-verify`.

### Report at the end of each step

- Current branch.
- Commits created (`git log --oneline develop..HEAD`).
- Confirmation that the working tree is clean.
- What is ready to push, waiting for approval.
