# PICKUPLY Design System

Source of truth for code: [`packages/design-tokens`](../../packages/design-tokens). This document
explains **how** to use the tokens. When the two disagree, the code wins and this file is fixed.

## 1. Brand

**Promise:** _"Your food, ready when you are."_ PICKUPLY removes waiting from takeaway.

**Personality:** premium but warm, energetic but calm, precise, food-first, international.

**Voice:** short, friendly and concrete. Talk about food and time, not about the system.

| Do                               | Don't                               |
| -------------------------------- | ----------------------------------- |
| "Your burger is on the grill 🔥" | "Order status updated to PREPARING" |
| "Ready in ~12 min"               | "Estimated preparation time: 720 s" |
| "Show this code at the counter"  | "Present QR authentication token"   |

Emoji: at most one, only in celebratory or status moments, never in buttons or errors.

### Logo

- **Mark:** a rounded **P** in Midnight ink on an Electric Orange tile. The bowl of the P is a
  **pickup point** — the Soft Mint dot is the order waiting at the counter.
- Files: `packages/design-tokens/assets/brand/*.svg`, rendered PNGs in `assets/png/`
  (`pnpm --filter @pickuply/design-tokens icons`).
- Wordmark: lowercase **pickuply** in Bricolage Grotesque ExtraBold, letter-spacing −2.
  In apps it is live text; for print and external partners, outline the text of
  `logo-lockup.svg` in a design tool first.
- Clear space: ¼ of the mark's width on every side. Minimum size: 20 px (digital).
- Never recolor the P, add shadows, outline the tile, or place the orange tile on an orange photo.

## 2. Color

Brand references: Electric Orange `#FF6B35`, Midnight Navy `#111827`, Warm Cream `#F8F5EF`,
Soft Mint `#B9E4D0`, Charcoal `#252525`. They are expanded into scales (`ember`, `midnight`,
`cream`, `mint`) plus feedback hues (`amber`, `sky`, `berry`) in `palette.ts`.

Components **only** use semantic roles (`colors.ts`), available in light and dark themes:

| Role                                        | Use                                                        |
| ------------------------------------------- | ---------------------------------------------------------- |
| `background`                                | Screen canvas (warm cream in light, deep midnight in dark) |
| `surface` / `surfaceMuted`                  | Cards, sheets, inputs / chips, skeletons, secondary panels |
| `surfaceInverse` + `textInverse`            | Promo banners, sticky cart bar                             |
| `text` / `textSecondary` / `textMuted`      | Hierarchy of text — all ≥ 4.5:1                            |
| `primary` + `onPrimary`                     | Main call to action. **Orange fill, ink text**             |
| `primaryText`                               | Orange used as text: prices, links, active tab label       |
| `accent` + `onAccent`                       | Mint highlights: "Ready", loyalty, success moments         |
| `success` `warning` `danger` `info` (+Soft) | Feedback text/icons on surfaces and their soft backgrounds |

**Key accessibility rule:** white text on Electric Orange is only ~2.8:1 and is forbidden. Primary
buttons use ink text on orange (~6.3:1) — this is also a distinctive brand signature.

Proportions on a typical screen: ~70% cream/surface, ~20% ink, ≤ 10% orange. Orange marks the
single most important action or information on a screen. If everything is orange, nothing is.

Every allowed text/background pair is tested against WCAG AA (`test/contrast.test.ts`).
Add the pair to the test before using a new combination.

### Order status colors

| Status    | Tone                 | Icon (Lucide)   |
| --------- | -------------------- | --------------- |
| PENDING   | Amber                | `clock`         |
| CONFIRMED | Sky                  | `circle-check`  |
| PREPARING | Ember (brand orange) | `chef-hat`      |
| READY     | Mint                 | `shopping-bag`  |
| COMPLETED | Midnight (neutral)   | `package-check` |
| CANCELLED | Berry                | `circle-x`      |

Color is never the only signal: always pair it with the icon and the label.

## 3. Typography

| Role    | Family               | Used for                                    |
| ------- | -------------------- | ------------------------------------------- |
| Display | Bricolage Grotesque  | Headlines, restaurant names, prices, timers |
| Text    | Plus Jakarta Sans    | All UI text, body, labels                   |
| Arabic  | IBM Plex Sans Arabic | Both roles when the locale is Arabic        |

Scale (`textStyles`): `displayXl 40`, `display 32`, `h1 28`, `h2 22`, `h3 18`, `bodyLg 17`,
`body 15`, `bodyStrong 15`, `label 14`, `caption 12`, `overline 11`, `price 18`, `timer 28`.

Rules: one `display`/`h1` per screen; prices, timers and order numbers use tabular figures; never
below 12 px; support Dynamic Type / font scaling up to 200% without clipping (wrap, don't truncate
key information).

## 4. Space, shape, depth

- **Spacing:** 4 px grid (`spacing[1] = 4` … `spacing[20] = 80`). Screen gutter 20 px on phones,
  24 px on tablets. Space between sections 32 px; inside cards 16 px.
- **Radius:** `xs 6` (tags) · `sm 10` (inputs, chips) · `md 14` (buttons, small cards) ·
  `lg 20` (cards, images) · `xl 28` (bottom sheets, hero) · `pill` (status pills, badges).
- **Shadows:** navy-tinted and subtle: `sm` resting cards, `md` raised/pressed-up, `lg` sheets and
  menus, `glow` only for the floating cart button. Dark theme relies on surface steps, not shadows.
- **Icons:** Lucide, outline, stroke 1.75, sizes 16/20/24/32. One icon family everywhere.

## 5. Imagery

- Food photography is the hero: bright, natural light, close crops, warm tones, real dishes.
- Restaurant cards: 16:10 cover, `radius.lg`; product cards: 1:1 or 4:3; detail: full-bleed.
- Text over photos always sits on a gradient scrim (`rgba(10,15,26,0)` → `0.6`).
- Missing image → branded placeholder (cream surface + muted category icon), never a broken image.
- Images load with a blur-up / fade (`duration.base`) and are cached.

## 6. Components (implemented in Phase 3 `packages/ui-native` and Phase 5 admin)

| Component       | Spec                                                                                                                                                                                    |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button          | `primary` (orange/ink), `secondary` (surfaceMuted/text), `ghost`, `danger`. Height 52 (customer) / 56 (staff), `radius.md`, `label` text, loading spinner keeps width, press scale 0.97 |
| IconButton      | 44×44 min hit area, circular, optional badge                                                                                                                                            |
| Card            | `surface`, `radius.lg`, `shadows.sm`, padding 16, press scale 0.985                                                                                                                     |
| RestaurantCard  | Cover image, logo chip, name (`h3`), cuisine · rating · prep time row, promo ribbon, open/closed state                                                                                  |
| ProductCard     | Image, name, short description (2 lines), `price` in `primaryText`, quick-add `+` button                                                                                                |
| Chip / Tab chip | `radius.sm` → `pill` when selected; selected = ink fill + cream text; animated indicator                                                                                                |
| Badge           | Cart count: orange pill, ink text, bouncy spring on change                                                                                                                              |
| StatusPill      | `statusTones[theme][status]` soft bg + onSoft text + icon                                                                                                                               |
| QuantityStepper | − / value / +, 44 px targets, haptic tick                                                                                                                                               |
| Input / Select  | Height 52, `radius.sm`, label above, helper/error below, focus ring `focus`                                                                                                             |
| BottomSheet     | `radius.xl` top corners, grabber, `scrim`, gentle spring, drag to dismiss                                                                                                               |
| Toast           | Bottom (above tab bar), inverse surface, auto-dismiss 3 s, swipe to dismiss                                                                                                             |
| Skeleton        | `surfaceMuted` blocks with shimmer (static when reduce-motion)                                                                                                                          |
| EmptyState      | Illustration/icon, `h3` title, one sentence, one action                                                                                                                                 |
| OrderTracker    | Steps `CONFIRMED → PREPARING → READY → COMPLETED`, animated fill, live ETA, QR code card                                                                                                |
| KitchenTicket   | Order number (`timer` style), elapsed timer, items with modifiers highlighted, priority/late border                                                                                     |
| KPI card (web)  | Label, value (`display`), delta vs previous period with arrow + color + text                                                                                                            |
| DataTable (web) | Sticky header, sortable columns, filters bar, row hover, pagination, empty/loading states                                                                                               |

Every interactive component has: default, pressed, focused, disabled, loading (where relevant)
states; an accessibility label/role; RTL-correct layout.

## 7. Navigation

**Customer app** — bottom tabs: **Home** · **Search** · **Orders** · **Profile**, plus a floating
cart bar that appears when the cart is not empty. Stack screens: Restaurant → Product sheet →
Cart → Checkout → Order tracking. Deep link `pickuply://orders/<token>` and
`https://<domain>/t/<token>` open tracking.

**Staff app** — tablet-first. Top bar: branch name, online/offline indicator, user menu. Main
modes: **Board** (Kanban: New · Preparing · Ready), **List**, **Scan**, **Stats**. Phone layout
collapses the board into segmented tabs.

**Admin web** — left sidebar (collapsible): Overview, Orders, Menu, Restaurant & Branches,
Employees, Analytics, Subscription, Settings. Platform super admins get a separate **Platform**
section. Top bar: restaurant/branch switcher, search, notifications, profile.

## 8. Motion

Tokens: `duration` (100/160/240/360/520 ms), `easing` (standard, enter, exit, emphasized),
`springs` (gentle, snappy, bouncy), `stagger` (40 ms, max 8 items), `pressScale`.

Principles: motion explains change; feedback ≤ 160 ms; screen transitions ≤ 360 ms; springs for
things you touch, curves for opacity/color; never delay navigation or input; animate
`transform`/`opacity` only (UI thread via Reanimated worklets).

| #   | Moment                 | Recipe                                                                           |
| --- | ---------------------- | -------------------------------------------------------------------------------- |
| 1   | Onboarding transitions | Pager with parallax illustration (0.3× speed) + fading copy                      |
| 2   | Logo introduction      | Tile scales 0.8→1 (gentle), P stroke draws in 520 ms, mint dot pops (bouncy)     |
| 3   | Screen transitions     | Native stack slide; modals slide up; shared image transition restaurant → detail |
| 4   | Restaurant cards       | Staggered fade + translateY 12→0, first 8 items only                             |
| 5   | Category selection     | Indicator slides with snappy spring; content cross-fades                         |
| 6   | Product image          | Shared-element zoom from card to sheet; scroll-linked scale on detail            |
| 7   | Add to cart            | Thumbnail flies along an arc to the cart bar, then the badge bounces             |
| 8   | Cart badge             | Scale 1→1.25→1 bouncy, number rolls                                              |
| 9   | Bottom sheets          | Gentle spring, scrim fades, rubber-band on overdrag                              |
| 10  | Modals                 | Fade + scale 0.96→1 (base)                                                       |
| 11  | Loading                | Skeleton shimmer 1.2 s loop; branded spinner only in buttons                     |
| 12  | Tracking progress      | Step fill animates along the track; active step pulses softly                    |
| 13  | Status change          | Pill morphs color; haptic success; screen-reader announcement                    |
| 14  | Order success          | Check draws in + light confetti in brand colors (once)                           |
| 15  | Button press           | Scale `pressScale.button` with snappy spring + light haptic                      |
| 16  | Tabs                   | Icon morphs outline→filled; label color cross-fades                              |
| 17  | Pull to refresh        | Logo P stroke progress, then spin until resolved                                 |
| 18  | Skeletons              | Same shape as final content; cross-fade to content (fast)                        |

**Reduced motion:** movement becomes a `duration.fast` fade; parallax, confetti, shimmer and
looping pulses are disabled; haptics remain. Web uses `prefers-reduced-motion` (durations → 0).

## 9. Accessibility

- WCAG 2.2 AA contrast (automated tests); color never the only signal.
- Touch targets ≥ 44 px (customer), ≥ 56 px (staff).
- Every control has an accessible label, role and state; images have alt text or are decorative.
- Respect font scaling, screen readers (VoiceOver/TalkBack), reduced motion, and keyboard
  navigation + visible focus on web.
- Live regions announce order status changes.

## 10. Localization & RTL

- Languages: French (default for Tunisia), English, Arabic. Currency TND with 3 decimals
  (`12,500 DT` in `fr-TN`, `TND 12.500` in `en-TN`, `12,500 د.ت.` in `ar-TN` — Tunisian Arabic
  uses Western digits). Always format with `Intl.NumberFormat`, never by hand.
- Arabic switches the layout to RTL: use logical properties (`start`/`end`, `marginStart`),
  mirror directional icons (back arrows, chevrons), never mirror the logo, media controls or
  numbers inside order codes.
- Arabic uses IBM Plex Sans Arabic for every text role; line heights +10% for Arabic script.
- Never concatenate translated strings; use ICU messages with plurals.
