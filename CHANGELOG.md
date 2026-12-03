# Changelog

All notable changes to PICKUPLY. The format follows [Keep a Changelog](https://keepachangelog.com/)
and the project uses [Semantic Versioning](https://semver.org/). Entries are generated from the
[Conventional Commits](https://www.conventionalcommits.org/) history (short hashes in brackets).

## [Unreleased]

Nothing yet.

## [0.1.0] — 2026-12-03

First release of the complete platform: customer app, staff app, admin dashboard and API.

### Highlights

- Customer app (Expo): discovery, dish customization, server-priced cart with promo codes,
  idempotent checkout, live tracking with QR pickup, reorder, reviews, loyalty, favorites.
- Staff app (Expo, tablet friendly): realtime kitchen board with alerts, version-checked status
  changes, QR / order-number pickup, availability toggles, daily stats.
- Admin dashboard (React): KPIs and charts, orders, menu editor with photos, analytics with CSV,
  promotions, team, branches and hours, subscription, platform administration.
- NestJS + PostgreSQL API: authentication with refresh-token rotation, RBAC with tenant
  isolation, order state machine, HMAC QR tokens, Socket.IO, public web tracking page.
- French, English and Arabic with full RTL in all three apps; translated validation messages and
  stable, translated API error codes.
- Tooling: rerunnable demo seed, phone-testing script, production Docker images (deployment
  only), CI with unit, end-to-end, Playwright and image smoke tests.

### Features

- **Design system:** add color palette, semantic themes and wcag contrast tests (2cc0520)
- **Design system:** add typography, spacing, radius, shadow and layout tokens (b5268a3)
- **Design system:** add motion tokens with reduced-motion fallbacks (3206549)
- **Design system:** add order status tones and icons (c26343b)
- **Design system:** generate css variables from tokens (1176785)
- **Design system:** add logo mark, app icons and icon generator (9a16846)
- **Shared packages:** add shared types package with order flow and money helpers (e5498e9)
- **Shared packages:** add shared zod validation schemas (9044699)
- **Database:** add initial prisma schema and migration (e3d0c8e)
- **API:** implement authentication with refresh token rotation (4b782d6)
- **API:** add pricing, promotion, prep-time, opening-hours and tracking-token domain logic (a0f73c3)
- **API:** add public restaurant discovery, search and menus (3a84f98)
- **API:** add restaurant, branch and opening hours management (8cda117)
- **API:** add menu, product, variant and extra management with branch availability (4606c74)
- **API:** add employee invitations and role management (27f8683)
- **API:** add localized order notifications with optional expo push (8683974)
- **API:** add socket.io realtime gateway for orders (2494c3f)
- **API:** add order quoting, creation, status workflow, qr pickup and tracking (19ee6e2)
- **API:** add platform super admin endpoints (cf4d9bd)
- **Database:** add realistic tunisian demo seed (013f5a9)
- **API:** add favorites, notification center, push devices and reorder ids (d901c80)
- **Design system:** generate nativewind tailwind preset and runtime theme variables (b022375)
- **Shared packages:** add api response contracts (ce871ad)
- **Design system:** add react native component library (1d0954d)
- **Customer app:** add api client, session, cart, queries, realtime and i18n (1bbc99f)
- **Customer app:** add onboarding, animated logo intro and authentication (2183727)
- **Customer app:** add home, search and restaurant screens (b9b11a8)
- **Customer app:** add product customization, cart and idempotent checkout (91ae00a)
- **Customer app:** add live order tracking with qr code and public tracking links (9526b26)
- **Customer app:** add order history, reorder, profile, favorites and notifications (432bee4)
- **Staff app:** add staff session, branch queries, optimistic transitions and realtime (619d7e3)
- **Staff app:** add staff sign-in, invitation password and branch selection (772b5d9)
- **Staff app:** add kitchen board with kanban, timers, delay alerts and new-order chime (a5ec7e5)
- **Staff app:** add qr pickup scanner with manual hand-over fallback (bd952ae)
- **Staff app:** add menu availability, today stats and settings (b8585d8)
- **Shared packages:** add promotion, analytics and plan change schemas (8d206e2)
- **API:** add restaurant analytics, order table, promotions and subscription endpoints (40a67c0)
- **API:** add validated image uploads with local storage driver (69a2613)
- **Dashboard:** add app shell, login, onboarding and workspace routing (0ef5caa)
- **Dashboard:** add live overview and analytics with charts and csv export (b2d2ddf)
- **Dashboard:** add live order table with filters and order actions (5c1c237)
- **Dashboard:** add menu editor, restaurant profile, branches and opening hours (f5e8506)
- **Dashboard:** add team, promotions and subscription management (7d6bcdd)
- **Dashboard:** add platform administration for super admins (723882f)
- **API:** add public web tracking page for qr codes (8a7ef39)
- **API:** deliver email through smtp when configured (3b38b33)
- **API:** enforce production configuration and emit json access logs (3aea289)
- **Database:** add production-safe reference data seed (841f050)
- **Dashboard:** add arabic translation, rtl layout and per-user language (8a92a74)
- **API:** type every error code against a closed shared list (f358c32)
- **Shared packages:** add translated fr/en/ar messages for every api error code (a44c67e)
- **Shared packages:** localize zod validation messages with stable rule keys (e3b7455)
- **Dashboard:** show translated api and validation errors only (5fb9010)
- **Customer app:** use shared translated errors and validation language in both apps (9e316bc)
- **API:** listen on all interfaces in dev and accept expo dev origins via cors policy (32d7d7d)
- **API:** guard demo data and reject demo-account sign-ins in production (71c27e0)
- **Database:** make the demo seed idempotent and non-destructive (1870316)

### Bug fixes

- **API:** await socket authentication before handling realtime messages (0dde2e4)
- **API:** build once before starting dev watchers (36f25b8)
- **API:** remove unnecessary type assertion in analytics controller (7925afa)
- **Shared packages:** show times in 24-hour format in tunisian locales (7679362)
- **Dashboard:** label select controls and make scrollable tables keyboard reachable (86725b2)
- **API:** configure json logger before app creation (2fc768d)
- **Infrastructure:** keep security headers on every dashboard location (9c40d50)
- **Repository:** patch ws and effect vulnerabilities with same-major overrides (6140d68)
- **Customer app:** add arabic plural forms and translation completeness tests to both apps (a613fed)
- **Staff app:** keep board segments on one line and shorten the french kitchen tab (07d46b8)
- **Customer app:** translate back and password accessibility labels and declare checkout modal (b6bfd92)

### Performance

- **Dashboard:** lazy-load the login route (a4241cd)

### Refactoring

- **Shared packages:** extract the http client into @pickuply/api-client (fa34005)
- **Dashboard:** make ui primitives direction-aware with logical properties (a5089a9)

### Tests

- **API:** add end-to-end tests for auth, tenancy, ordering, qr pickup and realtime (67aa7fd)
- **Customer app:** add cart, api client, component and dependency tests (b1cc1c5)
- **Staff app:** add workflow, ticket and dependency tests with maestro flow (0edb547)
- **API:** add e2e tests for analytics, promotions, subscriptions and uploads (2d2cb5e)
- **Dashboard:** add playwright end-to-end tests on desktop and mobile (e38e822)
- **API:** add tracking page e2e tests (3955444)
- **Dashboard:** add axe accessibility audits and tracking page browser test (bc62f3c)
- **Dashboard:** add translation completeness and arabic rtl playwright tests (318061a)

### Documentation

- **Repository:** update readme with windows setup (638ec09)
- **Repository:** add claude project guidelines (a7b80d4)
- **Repository:** add autonomous workflow rules, progress file and decision log (ca1dcce)
- **Design system:** add design system guide (0238753)
- **Design system:** record design decisions and document tokens package (bfa8bf6)
- **Repository:** update progress after design system phase (b59139f)
- **API:** document api, decisions and backend setup (2e5471d)
- **Customer app:** document customer app, maestro flows and decisions (c9cdd29)
- **Staff app:** record staff app decisions and progress (7f275b6)
- **Dashboard:** document dashboard, management api and decisions (bde47de)
- **Repository:** record integration phase progress and decisions (b6f3254)
- **Repository:** add deployment guide, security review and production decisions (673874f)
- **Repository:** mark all phases complete in progress file (add9cd5)
- **Repository:** state docker is for production deployment only (c8ac23e)
- **API:** document error codes and translation contract (058af48)
- **Repository:** add device testing guide and french manual test plan (1f7b111)
- **Repository:** document the rerunnable demo seed and its guards (75488c2)
- **Repository:** add real dashboard and mobile screenshots with a playwright showcase spec (d1ac3ac)
- **Repository:** rewrite readme as a project showcase (6b5659e)

### Continuous integration

- add lint and typecheck workflow (80d5e96)
- run tests (6d64357)
- run api end-to-end tests against postgresql (c0b015b)
- give type-aware lint enough memory and ignore build outputs (362698e)
- run playwright against the real api with demo data (7d917b8)
- run checks on every work branch push (8b5c6b6)
- guard against docker in local dev scripts and run on docs branches (f4f7946)

### Maintenance

- initialize PICKUPLY repository (7f6dc5b)
- **Repository:** configure pnpm workspace and folder structure (3f450f8)
- **Repository:** normalize line endings and editor settings (6b070ea)
- **Shared packages:** add shared typescript configuration (7982a28)
- **Repository:** configure eslint and prettier (5a28ccd)
- **Repository:** add environment templates and harden gitignore (c557abd)
- **Repository:** move pnpm-only settings to pnpm-workspace.yaml (9fbaa4a)
- **Database:** configure prisma (3b15dae)
- **Infrastructure:** add windows local database setup script (b3ff4f9)
- **Infrastructure:** allow non-interactive database setup via PGPASSWORD (427096d)
- **API:** scaffold nestjs 12 application (225bd7e)
- **Customer app:** scaffold expo sdk 58 app with nativewind and a single react copy (b929f3b)
- **Staff app:** scaffold expo staff app with camera, audio and keep-awake (f4118ea)
- **Dashboard:** scaffold vite dashboard with tailwind 4, shadcn/ui and design tokens (5202d09)
- **Infrastructure:** add production docker images, compose stack and ci smoke test (0d85d96)
- **Customer app:** add eas build profiles and dev client to both mobile apps (bc42535)
- **Infrastructure:** add database backup scripts (a20bf81)
- **Customer app:** add expo go start scripts and skip remote push in expo go (879a1ef)
- **Infrastructure:** add start-dev script that configures lan urls for phone testing (c5b39a7)

### Style

- **Customer app:** format maestro flows (98f4f9b)
- **Staff app:** format maestro flow (b98e70f)

[Unreleased]: https://github.com/AmirBenOthmen/PICKUPLY/compare/v0.1.0...develop
[0.1.0]: https://github.com/AmirBenOthmen/PICKUPLY/releases/tag/v0.1.0
