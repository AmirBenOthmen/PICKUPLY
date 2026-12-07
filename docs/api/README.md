# PICKUPLY API

NestJS 12 modular monolith in [`backend/api`](../../backend/api). Interactive documentation
(OpenAPI / Swagger) is served at **`http://localhost:3000/docs`** in development; the raw spec is
at `/docs/openapi.json`.

## Conventions

| Topic       | Rule                                                                                                     |
| ----------- | -------------------------------------------------------------------------------------------------------- |
| Base path   | `/v1` (except `/health`)                                                                                 |
| Auth        | `Authorization: Bearer <accessToken>`. Every route is private unless marked public.                      |
| Money       | Integers in **minor units** (TND millimes: `12500` = 12.500 TND). Never floats.                          |
| IDs         | UUIDv7 strings                                                                                           |
| Validation  | Shared Zod schemas from `@pickuply/validation`; failures return `400 VALIDATION_FAILED` with `details[]` |
| Errors      | `{ code, message, details?, requestId }` — clients translate `code`, never parse `message`               |
| Request ID  | Every response has `X-Request-Id`; send your own to correlate logs                                       |
| Idempotency | `POST /v1/orders` accepts `Idempotency-Key`; a retry returns the same order                              |
| Rate limits | 120 req/min/IP by default; 10/min on login/register/reset, 5/min on forgot-password                      |
| Pagination  | `?page=1&pageSize=20` → `{ items, page, pageSize, total }`                                               |

Common error codes: `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `*_NOT_FOUND` (404),
`ALREADY_EXISTS` / `STALE_ORDER` / `INVALID_TRANSITION` (409), `PLAN_LIMIT_*` (402),
pricing errors such as `PRODUCT_UNAVAILABLE`, `EXTRAS_INVALID`, `PROMO_*` (422).

### Error codes and translations

- The complete, closed list of codes is `API_ERROR_CODES` in
  `packages/shared-types/src/errors.ts`. `AppError` only accepts a code from that list (compile
  error otherwise) and `error-codes.spec.ts` fails if a listed code is never produced.
- Codes are a stable contract: never rename one; add a new code instead.
- Every code has a French, English and Arabic message in `packages/api-client/src/errors.ts`
  (`errorMessage(error, lang)`), used by the dashboard and both mobile apps. Unknown codes fall back
  to the HTTP status, then to a generic message. The English `message` is never displayed.
- `VALIDATION_FAILED` details are `{ path, code, message }` per field (`code` is Zod's issue code).
  Clients validate with the same schemas first; their messages are localized by
  `setValidationLanguage(lang)` from `@pickuply/validation` (custom rules use stable keys such as
  `PHONE_INVALID`, `PERCENT_MAX`).

## Authentication

| Method | Path                    | Notes                                                                      |
| ------ | ----------------------- | -------------------------------------------------------------------------- |
| POST   | `/auth/register`        | Creates a customer account → `{ user, tokens }`                            |
| POST   | `/auth/login`           | → `{ user, tokens }`                                                       |
| POST   | `/auth/refresh`         | Rotates the refresh token (single use; reuse revokes the session family)   |
| POST   | `/auth/logout`          | Revokes the session family                                                 |
| POST   | `/auth/password/forgot` | Always `202` (no account enumeration); emails a reset code                 |
| POST   | `/auth/password/reset`  | Code + new password; signs out everywhere. Also used for staff invitations |
| POST   | `/auth/password/change` | Authenticated                                                              |

Tokens: access JWT (15 min, HS256) + opaque refresh token (30 days, stored hashed).

## Customer

| Method | Path                      | Notes                                                          |
| ------ | ------------------------- | -------------------------------------------------------------- |
| GET    | `/me` · PATCH `/me`       | Profile, loyalty points, restaurant memberships                |
| GET    | `/cuisines`               | Public                                                         |
| GET    | `/discover/home`          | Public: featured restaurants, popular products, promotions     |
| GET    | `/restaurants`            | Public search: `q, cuisine, lat, lng, radiusKm, openNow, sort` |
| GET    | `/restaurants/:idOrSlug`  | Public: details, branches, opening hours, promotions           |
| GET    | `/restaurants/:id/menu`   | Public: `?branchId=` applies branch availability and prices    |
| POST   | `/orders/quote`           | Public: server-side pricing + prep-time estimate               |
| POST   | `/orders`                 | Create (`Idempotency-Key` recommended)                         |
| GET    | `/orders` · `/orders/:id` | Own orders only                                                |
| POST   | `/orders/:id/cancel`      | Only while `PENDING`                                           |
| POST   | `/orders/:id/review`      | Once, after `COMPLETED`                                        |
| GET    | `/public/tracking/:token` | Public tracking page data — no personal information            |

## Restaurant management (owners, managers, staff)

Permissions per role are defined in `src/common/auth/permissions.ts`; every call is checked
against the caller's membership, role and branch assignment.

| Method       | Path                                  | Permission                                                      |
| ------------ | ------------------------------------- | --------------------------------------------------------------- |
| POST         | `/restaurants`                        | any user → OWNER of a `PENDING_APPROVAL` restaurant             |
| GET          | `/manage/restaurants/:rid`            | member                                                          |
| PATCH        | `/manage/restaurants/:rid`            | `restaurant.update`                                             |
| GET/POST     | `/manage/restaurants/:rid/branches`   | member / `branch.manage` (plan limits)                          |
| PATCH/DELETE | `/manage/branches/:bid`               | `branch.manage`                                                 |
| PUT          | `/manage/branches/:bid/opening-hours` | `branch.manage`                                                 |
| GET          | `/manage/restaurants/:rid/menu`       | `menu.availability`                                             |
| POST         | `/manage/restaurants/:rid/categories` | `menu.manage`                                                   |
| PATCH/DELETE | `/manage/categories/:cid`             | `menu.manage`                                                   |
| POST         | `/manage/restaurants/:rid/products`   | `menu.manage`                                                   |
| PUT/DELETE   | `/manage/products/:pid`               | `menu.manage` (PUT replaces variants/extras)                    |
| PATCH        | `/manage/products/:pid/availability`  | `menu.availability`                                             |
| PUT          | `/manage/branches/:bid/products/:pid` | `menu.availability` (+ `menu.manage` for price override)        |
| GET/POST     | `/manage/restaurants/:rid/employees`  | `employee.manage`                                               |
| PATCH        | `/manage/employees/:mid`              | `employee.manage` (owners → managers & staff; managers → staff) |
| GET          | `/me/branches`                        | branches the user can work in                                   |
| GET          | `/staff/branches/:bid/orders`         | `order.view` (`?status=PENDING,CONFIRMED`)                      |
| GET          | `/staff/orders/:id`                   | `order.view`                                                    |
| POST         | `/staff/orders/:id/transitions`       | `order.manage` — `{ to, reason?, expectedVersion? }`            |
| POST         | `/staff/branches/:bid/pickups`        | `order.manage` — `{ token }` (raw token or full QR URL)         |
| GET          | `/staff/branches/:bid/stats`          | `analytics.view` (`?date=YYYY-MM-DD`)                           |

## Dashboard management

| Method         | Path                                                                                                | Permission            |
| -------------- | --------------------------------------------------------------------------------------------------- | --------------------- |
| GET            | `/manage/restaurants/:rid/analytics?from&to&branchId`                                               | `analytics.view`      |
| GET            | `/manage/restaurants/:rid/orders?status&branchId&q&from&to`                                         | `order.view`          |
| GET/POST       | `/manage/restaurants/:rid/promotions`                                                               | `promotion.manage`    |
| PATCH/DELETE   | `/manage/promotions/:id` (used codes are deactivated, not deleted)                                  | `promotion.manage`    |
| POST           | `/manage/restaurants/:rid/uploads` (multipart `file`; JPEG/PNG/WebP ≤ 5 MB, checked by magic bytes) | `menu.manage`         |
| GET            | `/manage/restaurants/:rid/subscription`                                                             | `subscription.manage` |
| POST           | `/manage/restaurants/:rid/subscription/upgrade-requests`                                            | `subscription.manage` |
| GET/PUT/DELETE | `/me/favorites…`, `GET /me/notifications`, `POST /me/notifications/read`, `POST /me/push-devices`   | authenticated         |

Uploaded files are served from `/uploads/*` (immutable, `nosniff`, cross-origin resource policy).

## Platform administration (`SUPER_ADMIN` only)

`GET /admin/stats` · `GET /admin/restaurants` · `PATCH /admin/restaurants/:id/status` ·
`GET /admin/users` · `PATCH /admin/users/:id/status` · `GET /admin/plans` · `PATCH /admin/restaurants/:id/plan` · `GET /admin/audit-logs`

## Order lifecycle

```
PENDING ──► CONFIRMED ──► PREPARING ──► READY ──► COMPLETED
   │            │              │           │
   └────────────┴──────────────┴───────────┴──► CANCELLED
```

- Transitions are defined once in `@pickuply/shared-types` (`ORDER_TRANSITIONS`).
- Each change increments `version`; send `expectedVersion` to refuse stale updates (`409 STALE_ORDER`).
- Repeating the current status is a no-op (safe double taps and retries).
- Customers may cancel only `PENDING` orders.
- `COMPLETED` marks cash payments `PAID` and credits loyalty points (1 point per TND).

## QR codes and tracking

- Each order has a random `trackingId`; the QR token is `trackingId.HMAC(trackingId)` signed with
  `TRACKING_TOKEN_SECRET`. It contains no personal data and cannot be guessed or forged.
- The QR encodes `PUBLIC_TRACKING_BASE_URL/<token>`. Customers get it in `order.tracking`.
- Opened in a browser, `/t/<token>` renders a mobile tracking page (FR/EN/AR, no personal data,
  auto-refresh, “open in the app” deep link).
- Staff scan it and call `POST /staff/branches/:bid/pickups`: the API checks the signature, the
  branch, and that the order is `READY`, then completes it atomically. A second scan returns
  `409 ALREADY_PICKED_UP`.

## Counter ordering and table QR (default mode, D-068)

`REMOTE_ORDERING_ENABLED` (default `false`) chooses how customers order:

- **`false` — counter mode.** The customer orders and pays at the till; `POST /orders` answers
  `403 REMOTE_ORDERING_DISABLED` and the customer app only shows the menu.
- **`true`** — customers can also order remotely from the app (flow above).

| Method | Path                                   | Notes                                                                                                              |
| ------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| POST   | `/staff/branches/:bid/orders`          | Till sale (`ORDER_MANAGE`): items only, server pricing, paid, created `CONFIRMED`, no customer. `Idempotency-Key`. |
| GET    | `/public/config`                       | `{ remoteOrdering }` for the apps                                                                                  |
| GET    | `/public/branches/:bid`                | Branch and restaurant names for the table page                                                                     |
| GET    | `/public/branches/:bid/orders/:number` | Ticket number → tracking token of **today's** order at this branch (rate limited, 30/min)                          |
| GET    | `/b/:bid` (no `/v1`)                   | Table QR page: form for the ticket number, redirects (303) to `/t/<token>?b=<bid>`; works without JavaScript       |
| GET    | `/b/:bid/poster` (no `/v1`)            | Printable poster with the table QR code pointing to `PUBLIC_API_URL/b/<bid>`                                       |

- Order numbers restart every day per branch (`001`, `002`…); the lookup only matches orders created
  today in the branch time zone, so yesterday's `#042` never answers for today's.
- The number is short and guessable on purpose (owner decision): the tracking page shows no personal
  data, only the status, the number and the branch.
- Counter orders have `channel: "COUNTER"`, `customer: null` and `cashierId` set; they get no push
  notifications and no loyalty points. The kitchen board shows them as "Counter".
- The tracking page (`/t-assets/track.js`) polls every 8 s and swaps in the new page without a
  reload. An opt-in button (`data-alert`) unlocks sound: on READY or CANCELLED the page beeps,
  vibrates and blinks its title. It only works while the page is open (no Web Push yet).

## Kitchen line statuses and till ticket (D-069)

| Method | Path                                     | Notes                                                                                                                                                                                      |
| ------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| POST   | `/staff/orders/:id/items/:itemId/status` | Body `{ to }` with `PENDING`, `PREPARING` or `READY` (`ORDER_MANAGE`). Idempotent. Allowed while the order is `CONFIRMED` or `PREPARING`, else `409 ORDER_ITEM_LOCKED`. Returns the order. |
| GET    | `/staff/orders/:id/receipt`              | `{ html }`: printable 80 mm customer ticket (number, lines, remarks, total, table QR). Language from `Accept-Language`.                                                                    |

- Lines move PENDING → PREPARING → READY; a line can go back one step (undo).
- The order follows its lines: the first line that starts moves a `CONFIRMED` order to `PREPARING`;
  when every line is `READY` the order becomes `READY` (normal transition: history, realtime,
  notifications). Moving the whole order to `READY` marks every line ready.
- Each line change increments the order `version` and emits `order.updated`.
- `OrderView.items[]` has `status` and `statusChangedAt`; `TrackingView.items[]` lists
  `{ name, variantName, quantity, status }` (no personal data).

## Realtime (Socket.IO)

Namespace **`/realtime`**. Handshake: `auth: { token: <accessToken> }` (optional).

| Direction       | Event           | Payload / ack                                              |
| --------------- | --------------- | ---------------------------------------------------------- |
| client → server | `branch.join`   | `{ branchId }` → `{ ok }` (staff, permission-checked)      |
| client → server | `order.track`   | `{ token }` → `{ ok, order }` (anyone with the QR token)   |
| server → client | `order.created` | `OrderRealtimePayload` to the branch room                  |
| server → client | `order.updated` | `OrderRealtimePayload` to branch, order and customer rooms |

Events are signals; clients refetch details over REST and must resync after reconnecting.
PostgreSQL remains the source of truth.

## Preparation-time estimate

Transparent formula in `src/domain/prep-estimate.ts`: max(branch baseline, slowest item) +
0.5 min per extra unit (≤ 10) + 1.5 min per order ahead (≤ 45), blended 50/50 with the branch's
average real preparation time over its last 30 orders once 5 samples exist; clamped to 5–180 min.
No machine learning is claimed.
