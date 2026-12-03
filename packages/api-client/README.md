# @pickuply/api-client

Framework-agnostic HTTP client for the PICKUPLY API, used by the customer app, the staff app and
the admin dashboard.

- `configureApi({ baseUrl, session })` — once at startup; `session` bridges the app's token store.
- `api<T>(path, { method, body, query, headers })` — JSON requests to `/v1/*`; errors are thrown as
  `ApiError { status, code, message, details }`.
- On `401`, the session is refreshed **once** (single-flight across concurrent requests, since
  refresh tokens are single-use) and the request is retried; if the refresh is rejected the session
  is cleared.

Response types come from `@pickuply/shared-types`.
