import * as shared from '@pickuply/shared-types';
import { describe, expect, it } from 'vitest';
import * as prisma from '../generated/prisma/enums.js';

/** The database enums and the shared client enums must never drift apart. */
describe('shared enums match prisma enums', () => {
  const pairs = [
    ['OrderStatus', prisma.OrderStatus, shared.OrderStatus],
    ['PlatformRole', prisma.PlatformRole, shared.PlatformRole],
    ['MemberRole', prisma.MemberRole, shared.MemberRole],
    ['UserStatus', prisma.UserStatus, shared.UserStatus],
    ['RestaurantStatus', prisma.RestaurantStatus, shared.RestaurantStatus],
    ['PaymentMethod', prisma.PaymentMethod, shared.PaymentMethod],
    ['PaymentStatus', prisma.PaymentStatus, shared.PaymentStatus],
    ['PromotionType', prisma.PromotionType, shared.PromotionType],
    ['ActorType', prisma.ActorType, shared.ActorType],
    ['SubscriptionStatus', prisma.SubscriptionStatus, shared.SubscriptionStatus],
    ['LoyaltyTransactionType', prisma.LoyaltyTransactionType, shared.LoyaltyTransactionType],
  ] as const;

  it.each(pairs)('%s', (_name, a, b) => {
    expect(Object.values(a).sort()).toEqual(Object.values(b).sort());
  });
});
