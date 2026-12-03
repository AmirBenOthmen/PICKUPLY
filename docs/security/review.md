# Security review — Phase 7

Date: 2026-12-03. Scope: API, customer app, staff app, admin dashboard, infrastructure.

## Controls in place

| Area                 | Control                                                                                                                                                                  | Where                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| Passwords            | scrypt (N=2^15), per-hash parameters, timing-safe compare, dummy hash for unknown emails                                                                                 | `modules/auth/password.ts`               |
| Sessions             | 15-min JWT (HS256 pinned), opaque refresh tokens stored as SHA-256, single-use rotation, family revocation on reuse, revoke-all on password reset and suspension         | `auth.service.ts`, `admin.service.ts`    |
| Account enumeration  | Same error for unknown email / wrong password; forgot-password always 202                                                                                                | `auth.service.ts`                        |
| Brute force          | 10/min/IP on login, register, reset; 5/min forgot; 120/min default; 60/min tracking                                                                                      | throttler decorators                     |
| Authorization        | Global guard (private by default), permission matrix per role, tenant + branch checks on every restaurant/branch operation, platform role separate from restaurant roles | `common/auth/*`                          |
| Tenant isolation     | Verified by e2e tests (other owners get 404, staff limited to assigned branches)                                                                                         | `test/tenancy.e2e-spec.ts`               |
| Input validation     | Shared Zod schemas on every body/query; UUID params; size limits                                                                                                         | `@pickuply/validation`, `ZodPipe`        |
| Prices & statuses    | Server-side pricing only; status transitions enforced by a state machine with optimistic versioning                                                                      | `domain/pricing.ts`, `orders.service.ts` |
| QR tokens            | Random id + HMAC-SHA256 signature, timing-safe verify, revocable, no personal data, idempotent pickup                                                                    | `domain/tracking-token.ts`               |
| Errors               | Uniform `{code,message,requestId}`; no stack traces, SQL or internals to clients                                                                                         | `exception.filter.ts`                    |
| Headers              | Helmet (CSP `script-src 'self'`, HSTS, nosniff, frame-ancestors), dashboard nginx headers                                                                                | `bootstrap.ts`, `admin.nginx.conf`       |
| CORS                 | Explicit allow-list; HTTPS-only in production (startup refuses otherwise)                                                                                                | `config/env.ts`                          |
| Uploads              | Magic-byte type check (JPEG/PNG/WebP), 5 MB, random names, `nosniff`, no SVG                                                                                             | `modules/uploads`                        |
| Public tracking page | HTML-escaped output, `noindex`, `no-store`, `no-referrer`, no customer data                                                                                              | `modules/tracking-page`                  |
| Secrets              | Env only, `.env` git-ignored, placeholders in examples, startup validation (length, no placeholders, distinct in production), generated locally                          | `config/env.ts`, setup script            |
| Client tokens        | Mobile: OS keychain (SecureStore). Web: sessionStorage                                                                                                                   | apps                                     |
| Audit                | Auth events, role/status/plan changes, cancellations, admin actions                                                                                                      | `AuditService`                           |
| Logs                 | JSON in production; access logs without query strings, bodies, tokens or personal data                                                                                   | `request-logger.ts`                      |
| Containers           | Non-root user, production dependencies only, health checks                                                                                                               | `infrastructure/docker`                  |

## Dependency audit (`pnpm audit --prod`)

- **Fixed:** `ws` < 8.23 (high, Socket.IO transport) and `effect` < 3.22.1 (high) via
  same-major `overrides` in `pnpm-workspace.yaml`.
- **Accepted (moderate, build-time only):** `glob` and `minimatch` inside Expo fingerprinting and
  Jest. They run on developer machines/CI, are not shipped in app bundles or the API, and the
  patched versions are new major versions their consumers do not support yet. Re-check on each
  Expo SDK upgrade.

## Recommendations before launch

1. Store production secrets in the host's secret manager; rotate `JWT_ACCESS_SECRET` and
   `TRACKING_TOKEN_SECRET` if ever exposed (rotation of the tracking secret invalidates QR codes).
2. Put the API behind the provided Caddy proxy only (it sets `trust proxy` to one hop).
3. Enable SMTP with SPF/DKIM on the sending domain.
4. Add uptime monitoring on `/health` and alerting on 5xx rates from the access logs.
5. External penetration test before the first public release.
6. Consider Redis-backed rate limiting when running more than one API instance (the in-memory
   limiter is per instance).
