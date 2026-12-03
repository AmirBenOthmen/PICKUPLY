import type { PrismaClient } from '../src/generated/prisma/client.js';

/**
 * Reference data required in every environment (production included): subscription plans and
 * cuisine categories. Idempotent upserts — safe to run on every deployment.
 */
export const PLANS = [
  {
    code: 'FREE',
    name: 'Free',
    priceMonthly: 0,
    maxBranches: 1,
    maxEmployees: 5,
    features: ['orders', 'qr-pickup', 'basic-stats'],
    position: 0,
  },
  {
    code: 'PREMIUM',
    name: 'Premium',
    priceMonthly: 79_000,
    maxBranches: 5,
    maxEmployees: 30,
    features: ['orders', 'qr-pickup', 'analytics', 'promotions', 'multi-branch'],
    position: 1,
  },
  {
    code: 'ENTERPRISE',
    name: 'Enterprise',
    priceMonthly: 249_000,
    maxBranches: null,
    maxEmployees: null,
    features: [
      'orders',
      'qr-pickup',
      'analytics',
      'promotions',
      'multi-branch',
      'priority-support',
      'api-access',
    ],
    position: 2,
  },
] as const;

export const CUISINES = [
  ['tunisienne', 'Tunisienne', 'soup'],
  ['street-food', 'Street food', 'sandwich'],
  ['burgers', 'Burgers', 'beef'],
  ['pizza', 'Pizza', 'pizza'],
  ['healthy', 'Healthy', 'salad'],
  ['cafe-patisserie', 'Café & pâtisserie', 'coffee'],
  ['grillades', 'Grillades', 'flame'],
  ['sushi', 'Sushi', 'fish'],
] as const;

export async function seedReferenceData(prisma: PrismaClient): Promise<void> {
  for (const p of PLANS) {
    const data = { ...p, features: [...p.features] };
    // Prices and limits are managed by platform admins after creation: only create, never overwrite.
    await prisma.subscriptionPlan.upsert({ where: { code: p.code }, create: data, update: {} });
  }
  for (const [i, [slug, name, icon]] of CUISINES.entries()) {
    await prisma.cuisine.upsert({
      where: { slug },
      create: { slug, name, icon, position: i },
      update: {},
    });
  }
}
