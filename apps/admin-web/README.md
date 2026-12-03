# PICKUPLY Admin

Web dashboard for restaurant owners, managers and PICKUPLY platform administrators.
Vite · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui · TanStack Query · React Router · Recharts.
Themed from `@pickuply/design-tokens` (`css/tokens.css`) — light/dark, reduced motion.

## Run

```powershell
pnpm --filter @pickuply/api dev          # API on :3000 (with demo data: db:seed)
pnpm --filter @pickuply/admin-web dev    # http://localhost:5173 (proxies /v1 to the API)
```

Demo accounts (password `Pickuply2026`): `owner@pickuply.dev`, `manager@pickuply.dev`,
`admin@pickuply.dev` (platform).

## Features

- **Overview** — KPIs vs previous period, revenue trend, orders per day, best sellers, recent orders (live)
- **Orders** — filters (status, branch, number), detail with items/history, advance or cancel (live)
- **Menu** — categories, dishes with photos, variants, option groups, availability
- **Analytics** — any date range / branch, prep time, peak hours, branch performance, CSV export
- **Promotions**, **Team** (invitations, roles, branches), **Restaurant & branches** (opening hours)
- **Subscription** — plan, usage vs limits, upgrade requests (billing not wired, see D-041)
- **Platform** (super admin) — stats, restaurant approval/suspension and plans, users, audit log

## Tests

`pnpm --filter @pickuply/admin-web test` (Vitest + Testing Library, happy-dom) ·
`pnpm --filter @pickuply/admin-web e2e` (Playwright, desktop + mobile; API must be running with
demo data; first run: `npx playwright install chromium`).
