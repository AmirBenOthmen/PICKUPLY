# @pickuply/design-tokens

Single source of truth for the PICKUPLY visual language. Guide: [docs/product/design-system.md](../../docs/product/design-system.md).

| Module          | Contents                                                             |
| --------------- | -------------------------------------------------------------------- |
| `palette.ts`    | Raw color scales (ember, midnight, cream, mint, amber, sky, berry)   |
| `colors.ts`     | Semantic light/dark themes (`lightTheme`, `darkTheme`)               |
| `typography.ts` | Font families, native font file names, web stacks, text styles       |
| `scale.ts`      | Spacing, radius, shadows, breakpoints, touch targets, z-index, icons |
| `motion.ts`     | Durations, easings, springs, stagger, press scale, reduced motion    |
| `status.ts`     | Order status tones, icons and tracker steps                          |
| `contrast.ts`   | WCAG contrast helpers                                                |
| `css.ts`        | CSS custom properties generator → `css/tokens.css`                   |

```ts
import { lightTheme, textStyles, spacing, springs } from '@pickuply/design-tokens';
```

```css
@import '@pickuply/design-tokens/css';
```

Scripts: `test` (contrast and consistency tests), `build` (regenerate `css/tokens.css`),
`icons` (render `assets/brand/*.svg` to `assets/png/`).
