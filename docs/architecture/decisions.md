# Decision log

Short records of decisions taken during development, newest last. Larger decisions may get a
dedicated ADR file in this folder.

| #     | Date       | Decision                                                    | Reason                                                                                             |
| ----- | ---------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| D-001 | 2026-12-03 | pnpm **10.34.9** pinned via `packageManager`                | Corepack 0.33 (bundled with Node 24.4) cannot run pnpm 11+; pnpm 10 is mature and Expo-compatible. |
| D-002 | 2026-12-03 | `nodeLinker: hoisted`                                       | React Native / Metro resolution is most reliable with a flat `node_modules`.                       |
| D-003 | 2026-12-03 | TypeScript **~6.0.3** in every package                      | typescript-eslint supports `<6.1`; Expo SDK 58 and NestJS CLI expect 6.0. TS 7 postponed.          |
| D-004 | 2026-12-03 | Prisma **7.10.1** (stable), not 8.0 RC                      | Production project; avoid release candidates.                                                      |
| D-005 | 2026-12-03 | **No Docker** for local development                         | User decision. Native PostgreSQL 19 Windows service, port 5432.                                    |
| D-006 | 2026-12-03 | One `.env.example` per runnable app                         | Expo (`EXPO_PUBLIC_*`) and Vite (`VITE_*`) load env files from the app folder.                     |
| D-007 | 2026-12-03 | Only `prisma` and `@prisma/engines` may run install scripts | pnpm 10 supply-chain protection; allowlist in `pnpm-workspace.yaml`.                               |
