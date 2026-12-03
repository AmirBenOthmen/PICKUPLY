# @pickuply/shared-types

Enums, constants and contract types shared by the API and every client. No runtime dependencies,
never imports Prisma. Compiled to `dist/` (`pnpm --filter @pickuply/shared-types build`) so both
Node (API) and bundlers (Expo, Vite) can consume it.

- `enums.ts` — OrderStatus, roles, statuses (kept identical to the Prisma enums by an API test)
- `order-flow.ts` — allowed order status transitions
- `money.ts` — integer minor units (TND = 3 decimals) and formatting
- `realtime.ts` — Socket.IO namespace, event names and payloads
