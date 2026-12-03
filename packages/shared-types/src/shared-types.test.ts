import { describe, expect, it } from 'vitest';
import {
  ACTIVE_ORDER_STATUSES,
  canTransition,
  formatMoney,
  isTerminal,
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  OrderStatus,
} from './index.js';

describe('order flow', () => {
  it('covers every status', () => {
    expect(Object.keys(ORDER_TRANSITIONS).sort()).toEqual([...ORDER_STATUSES].sort());
    expect(Object.values(OrderStatus).sort()).toEqual([...ORDER_STATUSES].sort());
  });

  it('follows the happy path', () => {
    expect(canTransition('PENDING', 'CONFIRMED')).toBe(true);
    expect(canTransition('CONFIRMED', 'PREPARING')).toBe(true);
    expect(canTransition('PREPARING', 'READY')).toBe(true);
    expect(canTransition('READY', 'COMPLETED')).toBe(true);
  });

  it('rejects skipping steps, going back, and leaving terminal states', () => {
    expect(canTransition('PENDING', 'READY')).toBe(false);
    expect(canTransition('READY', 'PREPARING')).toBe(false);
    expect(canTransition('COMPLETED', 'CANCELLED')).toBe(false);
    expect(canTransition('CANCELLED', 'PENDING')).toBe(false);
    expect(isTerminal('COMPLETED')).toBe(true);
    expect(ACTIVE_ORDER_STATUSES).not.toContain('COMPLETED');
  });
});

describe('money', () => {
  it('formats TND with 3 decimals per locale', () => {
    expect(formatMoney(12500, 'TND', 'fr-TN')).toBe('12,500 DT');
    expect(formatMoney(12500, 'TND', 'en-TN')).toBe('TND 12.500');
  });

  it('formats 2-decimal currencies', () => {
    expect(formatMoney(1999, 'EUR', 'en-IE')).toBe('€19.99');
  });
});
