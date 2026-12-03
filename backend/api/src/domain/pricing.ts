import type { CartItemInput } from '@pickuply/validation';
import type { ApiErrorCode, PromotionType } from '@pickuply/shared-types';

export interface CatalogExtra {
  id: string;
  name: string;
  priceDelta: number;
  isAvailable: boolean;
}
export interface CatalogExtraGroup {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  extras: CatalogExtra[];
}
export interface CatalogVariant {
  id: string;
  name: string;
  priceDelta: number;
  isAvailable: boolean;
  isDefault: boolean;
}
/** A product as sold by one branch (availability and price overrides already applied). */
export interface CatalogProduct {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
  prepMinutes: number;
  variants: CatalogVariant[];
  extraGroups: CatalogExtraGroup[];
}

export interface PricedLine {
  productId: string;
  productName: string;
  variantId: string | null;
  variantName: string | null;
  extras: { extraId: string; name: string; priceDelta: number }[];
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  notes: string | null;
  prepMinutes: number;
}

export class PricingError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

/**
 * Prices a cart exclusively from catalog data. Client-supplied prices do not exist in the
 * input type, so they cannot be trusted by mistake.
 */
export function priceCart(
  items: readonly CartItemInput[],
  catalog: ReadonlyMap<string, CatalogProduct>,
): { lines: PricedLine[]; subtotal: number } {
  const lines = items.map((item) => priceLine(item, catalog));
  return { lines, subtotal: lines.reduce((sum, l) => sum + l.lineTotal, 0) };
}

function priceLine(item: CartItemInput, catalog: ReadonlyMap<string, CatalogProduct>): PricedLine {
  const product = catalog.get(item.productId);
  const ctx = { productId: item.productId };
  if (!product) throw new PricingError('PRODUCT_NOT_FOUND', 'Product not found', ctx);
  if (!product.isAvailable) {
    throw new PricingError('PRODUCT_UNAVAILABLE', `${product.name} is not available`, ctx);
  }

  let variant: CatalogVariant | undefined;
  if (product.variants.length > 0) {
    variant = item.variantId
      ? product.variants.find((v) => v.id === item.variantId)
      : product.variants.find((v) => v.isDefault);
    if (!variant) {
      throw new PricingError(
        item.variantId ? 'INVALID_VARIANT' : 'VARIANT_REQUIRED',
        `Choose a valid option for ${product.name}`,
        ctx,
      );
    }
    if (!variant.isAvailable) {
      throw new PricingError('VARIANT_UNAVAILABLE', `${variant.name} is not available`, ctx);
    }
  } else if (item.variantId) {
    throw new PricingError('INVALID_VARIANT', `${product.name} has no options`, ctx);
  }

  if (new Set(item.extraIds).size !== item.extraIds.length) {
    throw new PricingError('DUPLICATE_EXTRA', 'An extra was selected twice', ctx);
  }
  const chosen: PricedLine['extras'] = [];
  for (const group of product.extraGroups) {
    const selected = group.extras.filter((e) => item.extraIds.includes(e.id));
    if (selected.length < group.minSelect || selected.length > group.maxSelect) {
      throw new PricingError(
        'EXTRAS_INVALID',
        `Choose between ${group.minSelect} and ${group.maxSelect} for "${group.name}"`,
        { ...ctx, groupId: group.id },
      );
    }
    for (const extra of selected) {
      if (!extra.isAvailable) {
        throw new PricingError('EXTRA_UNAVAILABLE', `${extra.name} is not available`, ctx);
      }
      chosen.push({ extraId: extra.id, name: extra.name, priceDelta: extra.priceDelta });
    }
  }
  if (chosen.length !== item.extraIds.length) {
    throw new PricingError('INVALID_EXTRA', 'An extra does not belong to this product', ctx);
  }

  const unitPrice = Math.max(
    0,
    product.price + (variant?.priceDelta ?? 0) + chosen.reduce((s, e) => s + e.priceDelta, 0),
  );
  return {
    productId: product.id,
    productName: product.name,
    variantId: variant?.id ?? null,
    variantName: variant?.name ?? null,
    extras: chosen,
    unitPrice,
    quantity: item.quantity,
    lineTotal: unitPrice * item.quantity,
    notes: item.notes ?? null,
    prepMinutes: product.prepMinutes,
  };
}

export interface PromotionRule {
  type: PromotionType;
  value: number;
  minSubtotal: number;
  maxDiscount: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
  perCustomerLimit: number | null;
  isActive: boolean;
}

/** Returns the discount in minor units, or throws a PricingError explaining why it does not apply. */
export function computeDiscount(
  subtotal: number,
  promo: PromotionRule,
  now: Date,
  customerUses: number,
): number {
  if (!promo.isActive) throw new PricingError('PROMO_INVALID', 'This code is not valid');
  if ((promo.startsAt && now < promo.startsAt) || (promo.endsAt && now >= promo.endsAt)) {
    throw new PricingError('PROMO_EXPIRED', 'This code is not active right now');
  }
  if (promo.usageLimit !== null && promo.usedCount >= promo.usageLimit) {
    throw new PricingError('PROMO_EXHAUSTED', 'This code has reached its usage limit');
  }
  if (promo.perCustomerLimit !== null && customerUses >= promo.perCustomerLimit) {
    throw new PricingError('PROMO_ALREADY_USED', 'You have already used this code');
  }
  if (subtotal < promo.minSubtotal) {
    throw new PricingError('PROMO_MIN_SUBTOTAL', 'Order total too low for this code', {
      minSubtotal: promo.minSubtotal,
    });
  }
  const raw = promo.type === 'PERCENT' ? Math.floor((subtotal * promo.value) / 100) : promo.value;
  return Math.min(subtotal, promo.maxDiscount ?? Number.POSITIVE_INFINITY, raw);
}
