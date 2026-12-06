import type { MenuProduct } from '@pickuply/shared-types';

/**
 * Till cart (D-050). Prices shown here are only a preview: the order total is always computed by
 * the server (quote, then counter order).
 */
export interface TillLine {
  /** Same product + variant + extras = same line (quantities add up). */
  key: string;
  productId: string;
  name: string;
  variantId?: string;
  variantName?: string;
  extraIds: string[];
  extraNames: string[];
  unitPrice: number;
  quantity: number;
}

export type TillAction =
  | { type: 'add'; line: Omit<TillLine, 'key'> }
  | { type: 'setQuantity'; key: string; quantity: number }
  | { type: 'clear' };

export const MAX_QUANTITY = 50;

export const lineKey = (l: Pick<TillLine, 'productId' | 'variantId' | 'extraIds'>) =>
  [l.productId, l.variantId ?? '', [...l.extraIds].sort().join('+')].join('|');

export function tillReducer(lines: TillLine[], action: TillAction): TillLine[] {
  switch (action.type) {
    case 'add': {
      const key = lineKey(action.line);
      const existing = lines.find((l) => l.key === key);
      if (existing) {
        return lines.map((l) =>
          l.key === key
            ? { ...l, quantity: Math.min(MAX_QUANTITY, l.quantity + action.line.quantity) }
            : l,
        );
      }
      return [...lines, { ...action.line, key }];
    }
    case 'setQuantity':
      return action.quantity <= 0
        ? lines.filter((l) => l.key !== action.key)
        : lines.map((l) =>
            l.key === action.key ? { ...l, quantity: Math.min(MAX_QUANTITY, action.quantity) } : l,
          );
    case 'clear':
      return [];
  }
}

/** Body sent to the API (quote and counter order): ids and quantities only, never prices. */
export const toOrderItems = (lines: TillLine[]) =>
  lines.map((l) => ({
    productId: l.productId,
    ...(l.variantId ? { variantId: l.variantId } : {}),
    extraIds: l.extraIds,
    quantity: l.quantity,
  }));

export const itemCount = (lines: TillLine[]) => lines.reduce((s, l) => s + l.quantity, 0);

/** A product can be added in one tap when there is nothing to choose. */
export const needsOptions = (p: MenuProduct) =>
  p.variants.filter((v) => v.isAvailable).length > 1 || p.extraGroups.length > 0;

/** Line for a product added in one tap (default variant, no extras). */
export function quickLine(p: MenuProduct): Omit<TillLine, 'key'> {
  const variant =
    p.variants.find((v) => v.isDefault && v.isAvailable) ?? p.variants.find((v) => v.isAvailable);
  return {
    productId: p.id,
    name: p.name,
    ...(variant ? { variantId: variant.id, variantName: variant.name } : {}),
    extraIds: [],
    extraNames: [],
    unitPrice: p.price + (variant?.priceDelta ?? 0),
    quantity: 1,
  };
}

/** One key per sale: retrying after a network error never creates a second order. */
export const newSaleKey = () =>
  `till-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
