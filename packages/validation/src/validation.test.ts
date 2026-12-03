import { describe, expect, it } from 'vitest';
import {
  createOrderSchema,
  openingHoursSchema,
  orderListQuerySchema,
  productSchema,
  registerSchema,
} from './index.js';

const uuid = '0192f3c4-5b6a-7c8d-9e0f-1a2b3c4d5e6f';

describe('registerSchema', () => {
  it('normalizes email and applies the default locale', () => {
    const r = registerSchema.parse({
      email: '  Amel@Example.TN ',
      password: 'harissa2026',
      firstName: 'Amel',
      lastName: 'Ben Salah',
    });
    expect(r.email).toBe('amel@example.tn');
    expect(r.locale).toBe('fr');
  });

  it('rejects weak passwords and bad phones', () => {
    const base = { email: 'a@b.tn', firstName: 'A', lastName: 'B' };
    expect(registerSchema.safeParse({ ...base, password: 'short1' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: 'nodigitshere' }).success).toBe(false);
    expect(
      registerSchema.safeParse({ ...base, password: 'good-pass-1', phone: '123' }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...base, password: 'good-pass-1', phone: '+21698123456' }).success,
    ).toBe(true);
  });
});

describe('productSchema', () => {
  const product = { categoryId: uuid, name: 'Lablabi', price: 4500 };

  it('accepts a minimal product with defaults', () => {
    const p = productSchema.parse(product);
    expect(p.variants).toEqual([]);
    expect(p.prepMinutes).toBe(8);
  });

  it('rejects inconsistent extra groups and fractional prices', () => {
    expect(
      productSchema.safeParse({
        ...product,
        extraGroups: [{ name: 'Sauce', minSelect: 3, maxSelect: 1, extras: [{ name: 'Harissa' }] }],
      }).success,
    ).toBe(false);
    expect(productSchema.safeParse({ ...product, price: 4.5 }).success).toBe(false);
  });
});

describe('order schemas', () => {
  it('requires at least one item and caps quantity', () => {
    expect(createOrderSchema.safeParse({ branchId: uuid, items: [] }).success).toBe(false);
    expect(
      createOrderSchema.safeParse({ branchId: uuid, items: [{ productId: uuid, quantity: 51 }] })
        .success,
    ).toBe(false);
    const ok = createOrderSchema.parse({
      branchId: uuid,
      items: [{ productId: uuid, quantity: 2 }],
    });
    expect(ok.paymentMethod).toBe('CASH_ON_PICKUP');
  });

  it('parses comma-separated status filters', () => {
    expect(orderListQuerySchema.parse({ status: 'PENDING,READY' }).status).toEqual([
      'PENDING',
      'READY',
    ]);
    expect(orderListQuerySchema.safeParse({ status: 'PENDING,NOPE' }).success).toBe(false);
  });
});

describe('openingHoursSchema', () => {
  it('validates HH:mm and rejects zero-length slots', () => {
    expect(
      openingHoursSchema.safeParse([{ dayOfWeek: 1, opensAt: '11:00', closesAt: '23:30' }]).success,
    ).toBe(true);
    expect(
      openingHoursSchema.safeParse([{ dayOfWeek: 1, opensAt: '25:00', closesAt: '23:30' }]).success,
    ).toBe(false);
    expect(
      openingHoursSchema.safeParse([{ dayOfWeek: 1, opensAt: '10:00', closesAt: '10:00' }]).success,
    ).toBe(false);
  });
});

describe('admin schemas', () => {
  it('normalizes promo codes and bounds percentages', async () => {
    const { promotionSchema, analyticsQuerySchema } = await import('./index.js');
    expect(
      promotionSchema.parse({ code: ' bienvenue ', title: 'Hello', type: 'PERCENT', value: 20 })
        .code,
    ).toBe('BIENVENUE');
    expect(
      promotionSchema.safeParse({ code: 'X1Y', title: 'Hi', type: 'PERCENT', value: 120 }).success,
    ).toBe(false);
    expect(
      promotionSchema.safeParse({ code: 'bad code', title: 'Hi', type: 'FIXED', value: 1000 })
        .success,
    ).toBe(false);
    expect(analyticsQuerySchema.safeParse({ from: '2026-12-10', to: '2026-12-01' }).success).toBe(
      false,
    );
  });
});
