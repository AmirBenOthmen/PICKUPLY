import { describe, expect, it } from 'vitest';
import { boundingBox, distanceKm } from './geo.js';
import { isOpenAt, localDay, localTime, toHHmm, toMinutes } from './opening-hours.js';
import { estimatePrepMinutes } from './prep-estimate.js';
import {
  type CatalogProduct,
  computeDiscount,
  priceCart,
  PricingError,
  type PromotionRule,
} from './pricing.js';
import { createTrackingId, signTrackingToken, verifyTrackingToken } from './tracking-token.js';

const TZ = 'Africa/Tunis'; // UTC+1, no DST

describe('opening hours', () => {
  // 2026-12-02 is a Wednesday (dayOfWeek 3).
  const at = (iso: string) => new Date(iso);

  it('computes local time in the branch time zone', () => {
    expect(localTime(at('2026-12-02T11:30:00Z'), TZ)).toEqual({
      dayOfWeek: 3,
      minutes: 12 * 60 + 30,
    });
    expect(localDay(at('2026-12-02T23:30:00Z'), TZ)).toBe('2026-12-03');
  });

  it('handles normal and overnight slots', () => {
    const slots = [
      { dayOfWeek: 3, opensAt: toMinutes('11:00'), closesAt: toMinutes('15:00') },
      { dayOfWeek: 3, opensAt: toMinutes('18:00'), closesAt: toMinutes('02:00') },
    ];
    expect(isOpenAt(slots, at('2026-12-02T10:30:00Z'), TZ)).toBe(true); // 11:30 Wed
    expect(isOpenAt(slots, at('2026-12-02T15:30:00Z'), TZ)).toBe(false); // 16:30 Wed
    expect(isOpenAt(slots, at('2026-12-02T23:30:00Z'), TZ)).toBe(true); // 00:30 Thu (overnight)
    expect(isOpenAt(slots, at('2026-12-03T01:30:00Z'), TZ)).toBe(false); // 02:30 Thu
  });

  it('treats a branch without schedule as open', () => {
    expect(isOpenAt([], new Date(), TZ)).toBe(true);
    expect(toHHmm(toMinutes('07:05'))).toBe('07:05');
  });
});

describe('geo', () => {
  it('computes distances between Tunis landmarks', () => {
    // Avenue Habib Bourguiba → La Marsa ≈ 17 km
    const d = distanceKm(36.8, 10.18, 36.8781, 10.3247);
    expect(d).toBeGreaterThan(14);
    expect(d).toBeLessThan(18);
    const box = boundingBox(36.8, 10.18, 5);
    expect(box.minLat).toBeLessThan(36.8);
    expect(box.maxLng).toBeGreaterThan(10.18);
  });
});

const id = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const burger: CatalogProduct = {
  id: id(1),
  name: 'Burger Harissa',
  price: 18000,
  isAvailable: true,
  prepMinutes: 12,
  variants: [
    { id: id(2), name: 'Simple', priceDelta: 0, isAvailable: true, isDefault: true },
    { id: id(3), name: 'Double', priceDelta: 6000, isAvailable: true, isDefault: false },
  ],
  extraGroups: [
    {
      id: id(4),
      name: 'Suppléments',
      minSelect: 0,
      maxSelect: 2,
      extras: [
        { id: id(5), name: 'Cheddar', priceDelta: 1500, isAvailable: true },
        { id: id(6), name: 'Oeuf', priceDelta: 1000, isAvailable: true },
        { id: id(7), name: 'Bacon', priceDelta: 2500, isAvailable: false },
      ],
    },
  ],
};
const catalog = new Map([[burger.id, burger]]);
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof PricingError ? e.code : 'OTHER';
  }
  return 'NONE';
};

describe('priceCart', () => {
  it('prices variants, extras and quantities from the catalog', () => {
    const { lines, subtotal } = priceCart(
      [{ productId: burger.id, variantId: id(3), extraIds: [id(5), id(6)], quantity: 2 }],
      catalog,
    );
    expect(lines[0]?.unitPrice).toBe(18000 + 6000 + 1500 + 1000);
    expect(subtotal).toBe(2 * 26500);
  });

  it('uses the default variant when none is chosen', () => {
    const { lines } = priceCart([{ productId: burger.id, extraIds: [], quantity: 1 }], catalog);
    expect(lines[0]?.variantName).toBe('Simple');
  });

  it('rejects invalid selections', () => {
    const line = (o: object) => () =>
      priceCart([{ productId: burger.id, extraIds: [], quantity: 1, ...o }], catalog);
    expect(code(line({ productId: id(99) }))).toBe('PRODUCT_NOT_FOUND');
    expect(code(line({ variantId: id(99) }))).toBe('INVALID_VARIANT');
    expect(code(line({ extraIds: [id(5), id(6), id(5)] }))).toBe('DUPLICATE_EXTRA');
    expect(code(line({ extraIds: [id(7)] }))).toBe('EXTRA_UNAVAILABLE');
    expect(code(line({ extraIds: [id(99)] }))).toBe('INVALID_EXTRA');
    const tooMany = {
      ...burger,
      extraGroups: burger.extraGroups.map((g) => ({ ...g, maxSelect: 1 })),
    };
    expect(
      code(() =>
        priceCart(
          [{ productId: burger.id, extraIds: [id(5), id(6)], quantity: 1 }],
          new Map([[burger.id, tooMany]]),
        ),
      ),
    ).toBe('EXTRAS_INVALID');
    const unavailable = new Map([[burger.id, { ...burger, isAvailable: false }]]);
    expect(
      code(() => priceCart([{ productId: burger.id, extraIds: [], quantity: 1 }], unavailable)),
    ).toBe('PRODUCT_UNAVAILABLE');
  });
});

describe('computeDiscount', () => {
  const now = new Date('2026-12-02T12:00:00Z');
  const promo: PromotionRule = {
    type: 'PERCENT',
    value: 20,
    minSubtotal: 10000,
    maxDiscount: 5000,
    startsAt: null,
    endsAt: null,
    usageLimit: 100,
    usedCount: 0,
    perCustomerLimit: 1,
    isActive: true,
  };

  it('applies percent with cap and fixed amounts', () => {
    expect(computeDiscount(20000, promo, now, 0)).toBe(4000);
    expect(computeDiscount(40000, promo, now, 0)).toBe(5000);
    expect(
      computeDiscount(15000, { ...promo, type: 'FIXED', value: 3000, maxDiscount: null }, now, 0),
    ).toBe(3000);
  });

  it('explains why a code does not apply', () => {
    expect(code(() => computeDiscount(5000, promo, now, 0))).toBe('PROMO_MIN_SUBTOTAL');
    expect(code(() => computeDiscount(20000, promo, now, 1))).toBe('PROMO_ALREADY_USED');
    expect(code(() => computeDiscount(20000, { ...promo, usedCount: 100 }, now, 0))).toBe(
      'PROMO_EXHAUSTED',
    );
    expect(code(() => computeDiscount(20000, { ...promo, endsAt: now }, now, 0))).toBe(
      'PROMO_EXPIRED',
    );
    expect(code(() => computeDiscount(20000, { ...promo, isActive: false }, now, 0))).toBe(
      'PROMO_INVALID',
    );
  });
});

describe('estimatePrepMinutes', () => {
  const base = {
    basePrepMinutes: 10,
    itemPrepMinutes: [8, 14],
    totalQuantity: 3,
    activeOrdersAhead: 0,
    historicalAvgMinutes: null,
  };

  it('uses the slowest item, complexity and queue', () => {
    expect(estimatePrepMinutes(base).minutes).toBe(15); // 14 + 1
    expect(estimatePrepMinutes({ ...base, activeOrdersAhead: 4 }).minutes).toBe(21); // 15 + 6
  });

  it('blends with history and clamps', () => {
    expect(estimatePrepMinutes({ ...base, historicalAvgMinutes: 25 }).minutes).toBe(20); // 0.5*15 + 0.5*25
    expect(
      estimatePrepMinutes({ ...base, basePrepMinutes: 1, itemPrepMinutes: [1], totalQuantity: 1 })
        .minutes,
    ).toBe(5);
    expect(
      estimatePrepMinutes({ ...base, activeOrdersAhead: 1000, basePrepMinutes: 170 }).minutes,
    ).toBe(180);
  });
});

describe('tracking tokens', () => {
  const secret = 'x'.repeat(48);

  it('round-trips and accepts full URLs', () => {
    const trackingId = createTrackingId();
    const token = signTrackingToken(trackingId, secret);
    expect(verifyTrackingToken(token, secret)).toBe(trackingId);
    expect(verifyTrackingToken(`https://pickuply.tn/t/${token}`, secret)).toBe(trackingId);
    expect(verifyTrackingToken(`https://pickuply.tn/t/${token}?utm=qr`, secret)).toBe(trackingId);
  });

  it('rejects tampered, foreign and malformed tokens', () => {
    const token = signTrackingToken(createTrackingId(), secret);
    const other = signTrackingToken(createTrackingId(), secret);
    const [idA] = token.split('.');
    const [, sigB] = other.split('.');
    expect(verifyTrackingToken(`${idA}.${sigB}`, secret)).toBeNull();
    expect(verifyTrackingToken(token, 'y'.repeat(48))).toBeNull();
    expect(verifyTrackingToken('not-a-token', secret)).toBeNull();
    expect(verifyTrackingToken(`${token}.extra`, secret)).toBeNull();
  });
});
