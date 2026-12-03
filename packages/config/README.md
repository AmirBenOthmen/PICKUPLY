# @pickuply/config

Shared tooling configuration for every workspace package.

## TypeScript presets

| Preset                                   | Used by                                        |
| ---------------------------------------- | ---------------------------------------------- |
| `@pickuply/config/tsconfig/base.json`    | Common strict settings (everything extends it) |
| `@pickuply/config/tsconfig/node.json`    | `backend/api`, Node scripts                    |
| `@pickuply/config/tsconfig/react.json`   | `apps/admin-web` (Vite)                        |
| `@pickuply/config/tsconfig/library.json` | `packages/*` shared libraries                  |

Expo apps extend `expo/tsconfig.base` (required by Expo) and add the strict flags from `base.json`.

Usage:

```json
{
  "extends": "@pickuply/config/tsconfig/node.json",
  "compilerOptions": { "outDir": "dist" },
  "include": ["src"]
}
```

## ESLint

`@pickuply/config/eslint` exports the shared flat config used by the root `eslint.config.mjs`.
