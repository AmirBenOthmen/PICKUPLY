# Deploying PICKUPLY

Target for launch: **one Linux server** (2 vCPU / 4 GB RAM is enough to start) running the
Docker Compose stack in `infrastructure/docker`.

> **Docker policy — production deployment only.** Docker is used exclusively to build and run
> the production images on the server (and to smoke-test them in CI). Local development on
> Windows never uses Docker: native PostgreSQL service + Node.js (see the root README). Do not
> add Docker to local development scripts or setup steps.

```
            HTTPS (Caddy, automatic certificates)
  admin.example.tn ──► admin (nginx, static dashboard)
  api.example.tn   ──► api (NestJS)  ──► db (PostgreSQL 17, volume)
  example.tn/t/*   ──► api (public QR tracking page)      └─► uploads (volume)
```

## 1. Prerequisites (owner actions)

| Item                                                                         | Why                                          |
| ---------------------------------------------------------------------------- | -------------------------------------------- |
| A server with Docker Engine + Compose plugin                                 | Runs the stack                               |
| Three DNS records (`api.`, `admin.`, tracking domain) pointing to the server | HTTPS + QR links                             |
| SMTP provider credentials (`SMTP_URL`)                                       | Password reset and staff invitations         |
| Optional: Expo/EAS account, Apple Developer and Google Play accounts         | Mobile builds, push notifications, app links |

## 2. First deployment

```sh
git clone <repository> /opt/pickuply && cd /opt/pickuply/infrastructure/docker
cp .env.production.example .env.production       # fill every CHANGE_ME
# Generate secrets on the server:
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
docker compose -f compose.production.yml --env-file .env.production up -d --build
docker compose -f compose.production.yml logs -f api
```

The `migrate` service runs `prisma migrate deploy` and the **reference-data seed** (plans,
cuisines) before the API starts. No demo data is ever loaded in production.

Create the first platform administrator (one time):

```sh
docker compose -f compose.production.yml exec db psql -U pickuply -c \
  "UPDATE \"User\" SET \"platformRole\"='SUPER_ADMIN' WHERE email='you@example.tn';"
```

(Register the account in the app or dashboard first.)

## 3. Releases and database migrations

1. Merge to `main` (release) after CI is green.
2. On the server: `git pull && docker compose -f compose.production.yml --env-file .env.production up -d --build`.
3. Migrations run automatically (`migrate` service) **before** the new API starts.

Migration rules: migrations are additive and backward compatible (add columns/tables, backfill,
then remove old columns in a later release). Never edit an applied migration. Create them in
development with `pnpm --filter @pickuply/api db:migrate --name <change>` and commit them.

**Rollback:** redeploy the previous image tag. Because migrations are backward compatible, the
previous API version keeps working on the newer schema; restore a backup only for data loss.

## 4. Backups

- `infrastructure/docker/backup.sh` — nightly `pg_dump` (custom format), 14 days retention; schedule
  with cron and copy the directory off-site (object storage).
- Uploaded images live in the `uploads` volume — include it in server snapshots.
- Restore: `docker compose ... exec -T db pg_restore -U pickuply --clean --no-owner -d pickuply < file.dump`.
- Test a restore every month on a staging machine.
- Local development: `infrastructure/scripts/backup-database.ps1`.

## 5. Monitoring and logs

- **Health:** `GET https://api.example.tn/health` (database included) — add it to an uptime
  monitor; containers also have Docker health checks.
- **Logs:** JSON lines on stdout (`docker compose logs api`); one access line per request with
  request id, status and duration — no personal data. Ship to any collector (Loki, CloudWatch…).
- **Alerts to set:** health check failures, 5xx rate, response time p95, disk usage, backup age.

## 6. Mobile apps (EAS)

Each app has `eas.json` with `development`, `preview` (internal APK) and `production` profiles.

```powershell
npm install -g eas-cli          # owner action (global tool)
cd apps/customer-mobile
eas init                        # creates the Expo project; set EAS_PROJECT_ID afterwards
eas build --profile preview --platform android
eas build --profile production --platform all
eas submit --profile production --platform android
```

Set `EXPO_PUBLIC_API_URL` to the production API in the `production` profile. For universal links,
set `APPLE_TEAM_ID` / `ANDROID_CERT_SHA256` on the API (served under `/.well-known/`).

## 7. Scaling later

The API is stateless except for Socket.IO rooms and the in-memory rate limiter. Before running
several API instances: add Redis (`REDIS_URL`) with the Socket.IO Redis adapter and Redis-backed
throttling, move uploads to S3-compatible storage (`StorageService` driver), and use a managed
PostgreSQL with point-in-time recovery.
