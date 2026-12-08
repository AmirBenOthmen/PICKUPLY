# Free demo hosting — Vercel + Render + Neon (D-071)

A public **demo** instance on free plans, separate from the production server setup in
[README.md](README.md). Do not use it for a real restaurant: free plans sleep, lose uploaded
images and have no backups.

```
  https://<project>.vercel.app        ──► admin dashboard (Vercel, static, vercel.json)
  https://pickuply-api.onrender.com   ──► API + table QR / tracking pages (Render, render.yaml)
                                           └─► PostgreSQL (Neon, free)
```

Vercel only serves the dashboard: the API needs a long-running process for Socket.IO, which
Vercel functions do not provide.

## 1. Database — Neon

1. Create a free project at neon.tech (region: Frankfurt).
2. Copy the connection string (`postgresql://…?sslmode=require`), **direct**, not pooled.

## 2. API — Render

1. Render dashboard → **New → Blueprint** → choose the GitHub repository. Render reads
   `render.yaml` (service `pickuply-api`, free plan, branch `main`).
2. Fill the asked values:
   - `DATABASE_URL`: the Neon string.
   - `PUBLIC_API_URL`: `https://pickuply-api.onrender.com` (the URL Render shows).
   - `PUBLIC_TRACKING_BASE_URL`: the same URL followed by `/t`.
   - `CORS_ORIGINS`: the Vercel URL (step 3). It can be set after the first Vercel deploy.
3. Each start applies migrations and the reference data (plans, cuisines).
4. Check `https://pickuply-api.onrender.com/health`.

`ALLOW_DEMO_ACCOUNTS=true` lets the `@pickuply.dev` demo accounts sign in although
`NODE_ENV=production`. Set it to `false` for anything that is not a demo.

### Demo data (once, from the development PC)

The demo seed refuses remote databases unless told otherwise. In PowerShell, from the repo root,
with the Neon string pasted in place of the placeholder (it stays in this window only):

```powershell
$env:DATABASE_URL = "<Neon connection string>"
$env:ALLOW_REMOTE_DEMO_SEED = "true"
pnpm --filter @pickuply/api db:deploy
pnpm --filter @pickuply/api db:seed
Remove-Item Env:DATABASE_URL, Env:ALLOW_REMOTE_DEMO_SEED
```

## 3. Dashboard — Vercel

1. Vercel → **Add New → Project** → import the repository. Keep **Root Directory** = repository
   root: `vercel.json` sets the install, build and output folder.
2. Environment variables:
   - `VITE_API_URL` = `https://pickuply-api.onrender.com`
   - `ENABLE_EXPERIMENTAL_COREPACK` = `1` (uses the pinned pnpm 10.34.9)
3. Deploy, then put the Vercel URL in Render's `CORS_ORIGINS` and redeploy the API.

## Mobile apps

Point `EXPO_PUBLIC_API_URL` in `apps/staff-mobile/.env` (and `apps/customer-mobile/.env`) to the
Render URL, then restart Expo: the phones no longer need to be on the same Wi-Fi as the PC.

## Free-plan limits

- Render sleeps after 15 minutes idle; the first request then takes about a minute.
- Render's disk is reset on each deploy or restart: uploaded product images disappear.
- Neon free: 0.5 GB storage, compute pauses when idle (first query slightly slower).
