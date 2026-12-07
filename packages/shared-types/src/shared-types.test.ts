import { describe, expect, it } from 'vitest';
import {
  ACTIVE_ORDER_STATUSES,
  canItemTransition,
  canTransition,
  formatMoney,
  isTerminal,
  NEXT_ITEM_STATUS,
  ORDER_ITEM_STATUSES,
  ORDER_ITEM_TRANSITIONS,
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  OrderStatus,
  orderStatusFromItems,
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

describe('order lines (kitchen)', () => {
  it('lets a cook move a line forward and undo one step', () => {
    expect(Object.keys(ORDER_ITEM_TRANSITIONS).sort()).toEqual([...ORDER_ITEM_STATUSES].sort());
    expect(canItemTransition('PENDING', 'PREPARING')).toBe(true);
    expect(canItemTransition('PREPARING', 'READY')).toBe(true);
    expect(canItemTransition('READY', 'PREPARING')).toBe(true);
    expect(canItemTransition('READY', 'PENDING')).toBe(false);
    for (const s of ORDER_ITEM_STATUSES)
      expect(canItemTransition(s, NEXT_ITEM_STATUS[s])).toBe(true);
  });

  it('starts the order with its first line and makes it ready with its last one', () => {
    expect(orderStatusFromItems('CONFIRMED', ['PENDING', 'PENDING'])).toBeNull();
    expect(orderStatusFromItems('CONFIRMED', ['PREPARING', 'PENDING'])).toBe('PREPARING');
    expect(orderStatusFromItems('CONFIRMED', ['READY', 'PENDING'])).toBe('PREPARING');
    expect(orderStatusFromItems('PREPARING', ['READY', 'PREPARING'])).toBeNull();
    expect(orderStatusFromItems('PREPARING', ['READY', 'READY'])).toBe('READY');
    expect(orderStatusFromItems('CONFIRMED', ['READY'])).toBe('READY');
    // Never moves an order backwards, nor one the kitchen is not working on.
    expect(orderStatusFromItems('PREPARING', ['PENDING', 'PENDING'])).toBeNull();
    expect(orderStatusFromItems('READY', ['PREPARING'])).toBeNull();
    expect(orderStatusFromItems('PENDING', ['READY'])).toBeNull();
    expect(orderStatusFromItems('PREPARING', [])).toBeNull();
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
